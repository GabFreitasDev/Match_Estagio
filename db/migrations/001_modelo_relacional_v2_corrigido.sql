-- =====================================================================
-- MIGRAÇÃO 001: banco atual -> Modelo Relacional v2 (corrigido)
--
-- O que faz:
--   * remove as tabelas ALERTA e DUVIDA (saíram do modelo)
--   * cria VAGA_BENEFICIO e move para ela o texto de VAGA.beneficios
--   * ajusta tipos, tamanhos, nulidade e valores padrão das colunas
--   * remove colunas que não existem mais (criado_em, aceite_lgpd_em, beneficios)
--   * converte os status de CANDIDATURA para SALVA/APLICADA/TESTES/ENTREVISTA/FINALIZADA
--   * recria CHECKs e chaves estrangeiras (com RESTRICT/CASCADE/SET NULL)
--   * cria os gatilhos da RN5 (status sequencial) e da RN3 (empresa dona da vaga)
--   * ajusta os índices
--
-- Roda dentro de uma transação: se qualquer passo falhar, NADA é alterado.
-- Se der erro no pgAdmin, execute:  ROLLBACK;
-- Não rode duas vezes (a trava do passo 0 impede).
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0) TRAVAS
-- ---------------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.vaga_beneficio') IS NOT NULL THEN
        RAISE EXCEPTION 'Migração já aplicada: a tabela vaga_beneficio já existe.';
    END IF;
    IF to_regclass('public.vaga') IS NULL OR to_regclass('public.empresa') IS NULL THEN
        RAISE EXCEPTION 'Banco vazio ou incompleto. Para um banco novo use db/schema.sql (npm run db:init).';
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1) TABELAS QUE SAÍRAM DO MODELO
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS alerta;
DROP TABLE IF EXISTS duvida;

-- ---------------------------------------------------------------------
-- 2) REMOVE TODOS OS CHECK E FK DAS TABELAS MANTIDAS
--    (são recriados, com nomes padronizados, no passo 6)
-- ---------------------------------------------------------------------
DO $$
DECLARE r RECORD;
BEGIN
    FOR r IN
        SELECT n.nspname AS esquema, c.relname AS tabela, k.conname
        FROM pg_constraint k
        JOIN pg_class c     ON c.oid = k.conrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND k.contype IN ('c', 'f')
          AND c.relname IN ('empresa', 'candidato', 'habilidade', 'vaga', 'vaga_habilidade',
                            'candidato_habilidade', 'candidatura', 'resumo_duvidas')
    LOOP
        EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT %I', r.esquema, r.tabela, r.conname);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 3) AJUSTE DOS DADOS EXISTENTES (para caber nas novas regras)
-- ---------------------------------------------------------------------

-- 3.1 CANDIDATURA: antigo fluxo -> novo fluxo do Kanban (decisão D4)
UPDATE candidatura SET status = CASE status
    WHEN 'INTERESSADO' THEN 'SALVA'
    WHEN 'INSCRITO'    THEN 'APLICADA'
    WHEN 'EM_ANALISE'  THEN 'TESTES'
    WHEN 'ENTREVISTA'  THEN 'ENTREVISTA'
    WHEN 'APROVADO'    THEN 'FINALIZADA'
    WHEN 'REPROVADO'   THEN 'FINALIZADA'
    ELSE status END;

-- 3.2 VAGA EXTERNA precisa de plataforma_origem e data_importacao
UPDATE vaga
   SET plataforma_origem = COALESCE(plataforma_origem, 'DESCONHECIDA'),
       data_importacao   = COALESCE(data_importacao, CURRENT_TIMESTAMP)
 WHERE origem = 'EXTERNA';

-- 3.3 VAGA INTERNA já publicada, mas sem modelo/curso/prazo, volta para RASCUNHO
DO $$
DECLARE qtd INTEGER;
BEGIN
    UPDATE vaga
       SET status_vaga = 'RASCUNHO', data_publicacao = NULL
     WHERE origem = 'INTERNA' AND status_vaga <> 'RASCUNHO'
       AND (modelo_trabalho IS NULL OR curso_desejado IS NULL OR prazo_inscricao IS NULL);
    GET DIAGNOSTICS qtd = ROW_COUNT;
    IF qtd > 0 THEN
        RAISE NOTICE '% vaga(s) voltaram para RASCUNHO por faltar modelo_trabalho, curso_desejado ou prazo_inscricao.', qtd;
    END IF;
END $$;

-- 3.4 RESUMO_DUVIDAS: campos que passam a ser obrigatórios / com faixa nova
UPDATE resumo_duvidas SET tema_principal = '(sem tema)' WHERE tema_principal IS NULL;
UPDATE resumo_duvidas SET modelo_ia = 'desconhecido'   WHERE modelo_ia IS NULL;
UPDATE resumo_duvidas SET qtd_duvidas = 1              WHERE qtd_duvidas < 1;

-- ---------------------------------------------------------------------
-- 4) VAGA_BENEFICIO (atributo multivalorado) + migração do texto antigo
-- ---------------------------------------------------------------------
CREATE TABLE vaga_beneficio (
    id_vaga    INTEGER NOT NULL,
    beneficio  VARCHAR(100) NOT NULL,
    PRIMARY KEY (id_vaga, beneficio),
    CONSTRAINT fk_vb_vaga FOREIGN KEY (id_vaga) REFERENCES vaga(id_vaga) ON DELETE CASCADE
);

-- "VT, VR; Plano de saúde" -> três linhas
INSERT INTO vaga_beneficio (id_vaga, beneficio)
SELECT DISTINCT v.id_vaga, left(trim(b.item), 100)
FROM vaga v
CROSS JOIN LATERAL regexp_split_to_table(v.beneficios, '\s*[,;\n]\s*') AS b(item)
WHERE v.beneficios IS NOT NULL AND trim(b.item) <> '';

-- ---------------------------------------------------------------------
-- 5) AJUSTE DAS COLUNAS
-- ---------------------------------------------------------------------

-- EMPRESA
ALTER TABLE empresa ALTER COLUMN email TYPE VARCHAR(255);
ALTER TABLE empresa DROP COLUMN IF EXISTS criado_em;

-- CANDIDATO
ALTER TABLE candidato ALTER COLUMN email TYPE VARCHAR(255);
ALTER TABLE candidato ALTER COLUMN curso TYPE VARCHAR(100);
ALTER TABLE candidato ALTER COLUMN aceite_lgpd DROP DEFAULT;
ALTER TABLE candidato DROP COLUMN IF EXISTS aceite_lgpd_em;
ALTER TABLE candidato DROP COLUMN IF EXISTS criado_em;

-- HABILIDADE
ALTER TABLE habilidade ALTER COLUMN categoria TYPE VARCHAR(15);

-- VAGA
ALTER TABLE vaga ALTER COLUMN titulo TYPE VARCHAR(200);
ALTER TABLE vaga ALTER COLUMN descricao DROP NOT NULL;
ALTER TABLE vaga ALTER COLUMN curso_desejado TYPE VARCHAR(100);
ALTER TABLE vaga ALTER COLUMN modelo_trabalho TYPE VARCHAR(10);
ALTER TABLE vaga ALTER COLUMN modelo_trabalho DROP NOT NULL;
ALTER TABLE vaga ALTER COLUMN plataforma_origem TYPE VARCHAR(50);
ALTER TABLE vaga ALTER COLUMN url_origem TYPE VARCHAR(2048);
ALTER TABLE vaga DROP COLUMN IF EXISTS beneficios;
ALTER TABLE vaga DROP COLUMN IF EXISTS criado_em;

-- VAGA_HABILIDADE: peso_match passa de NUMERIC para inteiro de 1 a 10
ALTER TABLE vaga_habilidade ALTER COLUMN peso_match DROP DEFAULT;
ALTER TABLE vaga_habilidade ALTER COLUMN peso_match TYPE SMALLINT
    USING LEAST(10, GREATEST(1, ROUND(peso_match)))::SMALLINT;
ALTER TABLE vaga_habilidade ALTER COLUMN peso_match SET DEFAULT 1;
ALTER TABLE vaga_habilidade ALTER COLUMN nivel_minimo DROP DEFAULT;   -- o modelo não define padrão

-- CANDIDATO_HABILIDADE
ALTER TABLE candidato_habilidade ALTER COLUMN nivel DROP DEFAULT;     -- o modelo não define padrão

-- CANDIDATURA
ALTER TABLE candidatura ALTER COLUMN status TYPE VARCHAR(10);
ALTER TABLE candidatura ALTER COLUMN status SET DEFAULT 'SALVA';

-- RESUMO_DUVIDAS
ALTER TABLE resumo_duvidas ALTER COLUMN tema_principal SET NOT NULL;
ALTER TABLE resumo_duvidas ALTER COLUMN modelo_ia TYPE VARCHAR(60);
ALTER TABLE resumo_duvidas ALTER COLUMN modelo_ia SET NOT NULL;
ALTER TABLE resumo_duvidas ALTER COLUMN qtd_duvidas DROP DEFAULT;

-- ---------------------------------------------------------------------
-- 6) RESTRIÇÕES: UNIQUE, CHECK e chaves estrangeiras
-- ---------------------------------------------------------------------
ALTER TABLE vaga ADD CONSTRAINT vaga_url_origem_key UNIQUE (url_origem);

-- CHECK
ALTER TABLE empresa ADD CONSTRAINT ck_empresa_origem CHECK (origem_cadastro IN ('PROPRIA', 'IMPORTADA'));
ALTER TABLE empresa ADD CONSTRAINT ck_empresa_cadastro_proprio CHECK (
    origem_cadastro = 'IMPORTADA'
    OR (cnpj IS NOT NULL AND email IS NOT NULL AND senha_hash IS NOT NULL));

ALTER TABLE candidato ADD CONSTRAINT ck_candidato_periodo CHECK (periodo_atual > 0);
ALTER TABLE candidato ADD CONSTRAINT ck_candidato_lgpd CHECK (aceite_lgpd = TRUE);

ALTER TABLE habilidade ADD CONSTRAINT ck_habilidade_categoria
    CHECK (categoria IN ('TECNICA', 'COMPORTAMENTAL', 'IDIOMA'));

ALTER TABLE vaga ADD CONSTRAINT ck_vaga_periodo CHECK (periodo_minimo > 0);
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_modelo CHECK (modelo_trabalho IN ('PRESENCIAL', 'HIBRIDO', 'REMOTO'));
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_carga CHECK (carga_horaria_semanal BETWEEN 1 AND 40);
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_bolsa CHECK (valor_bolsa >= 0);
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_qtd CHECK (qtd_vagas >= 1);
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_prazo CHECK (
    prazo_inscricao IS NULL OR data_publicacao IS NULL OR prazo_inscricao >= data_publicacao);
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_status CHECK (status_vaga IN ('RASCUNHO', 'ABERTA', 'PAUSADA', 'ENCERRADA'));
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_origem CHECK (origem IN ('INTERNA', 'EXTERNA'));
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_externa CHECK (
    (origem = 'EXTERNA' AND plataforma_origem IS NOT NULL
        AND url_origem IS NOT NULL AND data_importacao IS NOT NULL)
    OR
    (origem = 'INTERNA' AND id_candidato_importador IS NULL AND plataforma_origem IS NULL
        AND url_origem IS NULL AND data_importacao IS NULL));
ALTER TABLE vaga ADD CONSTRAINT ck_vaga_interna_publicada CHECK (
    origem <> 'INTERNA' OR status_vaga = 'RASCUNHO'
    OR (modelo_trabalho IS NOT NULL AND curso_desejado IS NOT NULL AND prazo_inscricao IS NOT NULL));

ALTER TABLE vaga_habilidade ADD CONSTRAINT ck_vh_nivel CHECK (nivel_minimo BETWEEN 1 AND 5);
ALTER TABLE vaga_habilidade ADD CONSTRAINT ck_vh_peso CHECK (peso_match BETWEEN 1 AND 10);

ALTER TABLE candidato_habilidade ADD CONSTRAINT ck_ch_nivel CHECK (nivel BETWEEN 1 AND 5);
ALTER TABLE candidato_habilidade ADD CONSTRAINT ck_ch_anos CHECK (anos_experiencia >= 0);

ALTER TABLE candidatura ADD CONSTRAINT ck_candidatura_status
    CHECK (status IN ('SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA', 'FINALIZADA'));
ALTER TABLE candidatura ADD CONSTRAINT ck_candidatura_posicao CHECK (posicao_kanban >= 0);
ALTER TABLE candidatura ADD CONSTRAINT ck_candidatura_taxa CHECK (taxa_match BETWEEN 0 AND 100);

ALTER TABLE resumo_duvidas ADD CONSTRAINT ck_resumo_qtd CHECK (qtd_duvidas >= 1);
ALTER TABLE resumo_duvidas ADD CONSTRAINT ck_resumo_resposta CHECK (
    (resposta_oficial IS NULL AND respondido_em IS NULL AND id_empresa_resposta IS NULL)
    OR (resposta_oficial IS NOT NULL AND respondido_em IS NOT NULL AND id_empresa_resposta IS NOT NULL));

-- Chaves estrangeiras e ações referenciais (seção 7 do documento)
ALTER TABLE vaga ADD CONSTRAINT fk_vaga_empresa FOREIGN KEY (id_empresa)
    REFERENCES empresa(id_empresa) ON DELETE RESTRICT;
ALTER TABLE vaga ADD CONSTRAINT fk_vaga_candidato_importador FOREIGN KEY (id_candidato_importador)
    REFERENCES candidato(id_candidato) ON DELETE SET NULL;
ALTER TABLE vaga_habilidade ADD CONSTRAINT fk_vh_vaga FOREIGN KEY (id_vaga)
    REFERENCES vaga(id_vaga) ON DELETE CASCADE;
ALTER TABLE vaga_habilidade ADD CONSTRAINT fk_vh_habilidade FOREIGN KEY (id_habilidade)
    REFERENCES habilidade(id_habilidade) ON DELETE RESTRICT;
ALTER TABLE candidato_habilidade ADD CONSTRAINT fk_ch_candidato FOREIGN KEY (id_candidato)
    REFERENCES candidato(id_candidato) ON DELETE CASCADE;
ALTER TABLE candidato_habilidade ADD CONSTRAINT fk_ch_habilidade FOREIGN KEY (id_habilidade)
    REFERENCES habilidade(id_habilidade) ON DELETE RESTRICT;
ALTER TABLE candidatura ADD CONSTRAINT fk_candidatura_candidato FOREIGN KEY (id_candidato)
    REFERENCES candidato(id_candidato) ON DELETE CASCADE;
ALTER TABLE candidatura ADD CONSTRAINT fk_candidatura_vaga FOREIGN KEY (id_vaga)
    REFERENCES vaga(id_vaga) ON DELETE RESTRICT;
ALTER TABLE resumo_duvidas ADD CONSTRAINT fk_resumo_vaga FOREIGN KEY (id_vaga)
    REFERENCES vaga(id_vaga) ON DELETE CASCADE;
ALTER TABLE resumo_duvidas ADD CONSTRAINT fk_resumo_empresa FOREIGN KEY (id_empresa_resposta)
    REFERENCES empresa(id_empresa) ON DELETE RESTRICT;

-- ---------------------------------------------------------------------
-- 7) GATILHOS
-- ---------------------------------------------------------------------
CREATE FUNCTION fn_candidatura_valida_status() RETURNS trigger AS $$
DECLARE
    etapas TEXT[] := ARRAY['SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA', 'FINALIZADA'];
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF array_position(etapas, NEW.status) IS DISTINCT FROM array_position(etapas, OLD.status) + 1 THEN
            RAISE EXCEPTION 'Transição de status inválida: % -> % (só é permitido avançar para a etapa seguinte).',
                OLD.status, NEW.status USING ERRCODE = '23514';
        END IF;
    END IF;
    NEW.data_atualizacao := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_candidatura_status
    BEFORE UPDATE ON candidatura
    FOR EACH ROW EXECUTE FUNCTION fn_candidatura_valida_status();

CREATE FUNCTION fn_resumo_valida_empresa() RETURNS trigger AS $$
BEGIN
    IF NEW.id_empresa_resposta IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM vaga WHERE id_vaga = NEW.id_vaga AND id_empresa = NEW.id_empresa_resposta
    ) THEN
        RAISE EXCEPTION 'A resposta deve ser dada pela empresa dona da vaga.' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_resumo_empresa
    BEFORE INSERT OR UPDATE ON resumo_duvidas
    FOR EACH ROW EXECUTE FUNCTION fn_resumo_valida_empresa();

-- ---------------------------------------------------------------------
-- 8) ÍNDICES
-- ---------------------------------------------------------------------
DROP INDEX IF EXISTS idx_vaga_status_prazo;   -- substituído por idx_vaga_recomendacao
CREATE INDEX idx_vaga_recomendacao ON vaga (status_vaga, curso_desejado, prazo_inscricao);
CREATE INDEX idx_vaga_importador   ON vaga (id_candidato_importador);
CREATE INDEX idx_resumo_empresa    ON resumo_duvidas (id_empresa_resposta);

COMMIT;

-- ---------------------------------------------------------------------
-- CONFERÊNCIA: deve listar exatamente as 9 tabelas do modelo
-- ---------------------------------------------------------------------
SELECT table_name AS tabela
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;
