-- =====================================================================
-- MIGRAÇÃO 002: 2 Views, 2 Functions e 2 Stored Procedures
--
-- Operação puramente aditiva (não altera tabelas nem apaga dados).
-- Os 2 Triggers do modelo (trg_candidatura_status / RN5 e
-- trg_resumo_empresa / RN3) já existem desde db/schema.sql e 001_*.sql.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1) VIEW — VISÃO DO CANDIDATO (vitrine segura de vagas abertas)
-- Abstrai JOINs entre VAGA, EMPRESA, VAGA_BENEFICIO e VAGA_HABILIDADE,
-- ocultando dados sensíveis da empresa (cnpj, email, senha_hash).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_vagas_abertas_candidato AS
SELECT
    v.id_vaga,
    v.titulo,
    v.descricao,
    v.curso_desejado,
    v.periodo_minimo,
    v.modelo_trabalho,
    v.cidade,
    v.uf,
    v.carga_horaria_semanal,
    v.valor_bolsa,
    v.qtd_vagas,
    v.data_publicacao,
    v.prazo_inscricao,
    (v.prazo_inscricao - CURRENT_DATE) AS dias_restantes,
    v.origem,
    v.plataforma_origem,
    v.url_origem,
    e.id_empresa,
    e.razao_social AS empresa_nome,
    e.setor        AS empresa_setor,
    COALESCE((
        SELECT STRING_AGG(vb.beneficio, ', ' ORDER BY vb.beneficio)
        FROM vaga_beneficio vb
        WHERE vb.id_vaga = v.id_vaga
    ), 'Sem benefícios informados') AS beneficios,
    (
        SELECT COUNT(*)::INTEGER
        FROM vaga_habilidade vh
        WHERE vh.id_vaga = v.id_vaga
    ) AS qtd_habilidades_exigidas
FROM vaga v
INNER JOIN empresa e ON e.id_empresa = v.id_empresa
WHERE v.status_vaga = 'ABERTA'
  AND (v.prazo_inscricao IS NULL OR v.prazo_inscricao >= CURRENT_DATE);

-- ---------------------------------------------------------------------
-- 2) VIEW — VISÃO DA EMPRESA (painel gerencial das vagas)
-- Consolida métricas de candidaturas, média de match e dúvidas
-- pendentes de resposta oficial por vaga, sem expor dados dos alunos.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_painel_vagas_empresa AS
SELECT
    e.id_empresa,
    e.razao_social AS empresa_nome,
    v.id_vaga,
    v.titulo,
    v.status_vaga,
    v.modelo_trabalho,
    v.curso_desejado,
    v.valor_bolsa,
    v.qtd_vagas,
    v.data_publicacao,
    v.prazo_inscricao,
    COALESCE((
        SELECT COUNT(*)::INTEGER
        FROM candidatura k
        WHERE k.id_vaga = v.id_vaga
    ), 0) AS total_candidaturas,
    COALESCE((
        SELECT COUNT(*)::INTEGER
        FROM candidatura k
        WHERE k.id_vaga = v.id_vaga
          AND k.status IN ('ENTREVISTA', 'FINALIZADA')
    ), 0) AS em_etapa_avancada,
    (
        SELECT ROUND(AVG(k.taxa_match), 2)
        FROM candidatura k
        WHERE k.id_vaga = v.id_vaga
          AND k.taxa_match IS NOT NULL
    ) AS media_taxa_match,
    COALESCE((
        SELECT COUNT(*)::INTEGER
        FROM resumo_duvidas r
        WHERE r.id_vaga = v.id_vaga
          AND r.resposta_oficial IS NULL
    ), 0) AS duvidas_pendentes
FROM vaga v
INNER JOIN empresa e ON e.id_empresa = v.id_empresa;

-- ---------------------------------------------------------------------
-- 3) FUNCTION 1 — fn_vaga_aceita_inscricao(id_vaga)
-- Verifica se uma vaga está ABERTA e com prazo válido.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_vaga_aceita_inscricao(p_id_vaga INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM vaga v
        WHERE v.id_vaga = p_id_vaga
          AND v.status_vaga = 'ABERTA'
          AND (v.prazo_inscricao IS NULL OR v.prazo_inscricao >= CURRENT_DATE)
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- 4) FUNCTION 2 — fn_calcular_taxa_match(id_candidato, id_vaga)
-- Calcula a compatibilidade (0.00 a 100.00) ponderando peso_match (1..10)
-- e nivel_minimo (1..5) das habilidades da vaga vs perfil do candidato.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_calcular_taxa_match(
    p_id_candidato INTEGER,
    p_id_vaga      INTEGER
) RETURNS NUMERIC(5,2) AS $$
DECLARE
    v_soma_pesos    NUMERIC := 0;
    v_soma_creditos NUMERIC := 0;
BEGIN
    SELECT
        COALESCE(SUM(vh.peso_match), 0),
        COALESCE(SUM(
            CASE
                WHEN ch.id_habilidade IS NULL THEN 0
                WHEN ch.nivel >= vh.nivel_minimo THEN vh.peso_match::NUMERIC
                ELSE vh.peso_match::NUMERIC * (ch.nivel::NUMERIC / vh.nivel_minimo::NUMERIC)
            END
        ), 0)
    INTO v_soma_pesos, v_soma_creditos
    FROM vaga_habilidade vh
    LEFT JOIN candidato_habilidade ch
           ON ch.id_habilidade = vh.id_habilidade
          AND ch.id_candidato  = p_id_candidato
    WHERE vh.id_vaga = p_id_vaga;

    IF v_soma_pesos = 0 THEN
        RETURN 0.00;
    END IF;

    RETURN ROUND(LEAST(100.00, GREATEST(0.00, (v_soma_creditos / v_soma_pesos) * 100.00)), 2);
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- 5) STORED PROCEDURE 1 — sp_registrar_candidatura
-- Valida candidato, elegibilidade da vaga, calcula taxa_match e
-- posicao_kanban e insere a candidatura (respeitando RN2 / uq_candidatura).
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_candidatura(
    p_id_candidato INTEGER,
    p_id_vaga      INTEGER,
    p_status       VARCHAR DEFAULT 'SALVA'
)
LANGUAGE plpgsql AS $$
DECLARE
    v_taxa    NUMERIC(5,2);
    v_posicao INTEGER;
BEGIN
    IF p_status NOT IN ('SALVA', 'APLICADA') THEN
        RAISE EXCEPTION 'Status inicial inválido: %. Use SALVA ou APLICADA.', p_status
            USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM candidato WHERE id_candidato = p_id_candidato) THEN
        RAISE EXCEPTION 'Candidato % não encontrado.', p_id_candidato
            USING ERRCODE = '23503';
    END IF;

    IF NOT fn_vaga_aceita_inscricao(p_id_vaga) THEN
        RAISE EXCEPTION 'A vaga % não está aberta ou está fora do prazo de inscrição.', p_id_vaga
            USING ERRCODE = '23514';
    END IF;

    v_taxa := fn_calcular_taxa_match(p_id_candidato, p_id_vaga);

    SELECT COALESCE(MAX(posicao_kanban), -1) + 1
      INTO v_posicao
      FROM candidatura
     WHERE id_candidato = p_id_candidato
       AND status = p_status;

    INSERT INTO candidatura (id_candidato, id_vaga, status, posicao_kanban, taxa_match)
    VALUES (p_id_candidato, p_id_vaga, p_status, v_posicao, v_taxa);
END;
$$;

-- ---------------------------------------------------------------------
-- 6) STORED PROCEDURE 2 — sp_encerrar_vagas_vencidas
-- Rotina de manutenção que encerra vagas ABERTAS/PAUSADAS com prazo vencido.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_encerrar_vagas_vencidas()
LANGUAGE plpgsql AS $$
DECLARE
    v_qtd INTEGER;
BEGIN
    UPDATE vaga
       SET status_vaga = 'ENCERRADA'
     WHERE status_vaga IN ('ABERTA', 'PAUSADA')
       AND prazo_inscricao IS NOT NULL
       AND prazo_inscricao < CURRENT_DATE;

    GET DIAGNOSTICS v_qtd = ROW_COUNT;
    RAISE NOTICE '% vaga(s) vencida(s) encerrada(s).', v_qtd;
END;
$$;

COMMIT;
