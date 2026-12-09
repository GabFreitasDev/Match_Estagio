# Objetos Programáveis do Banco de Dados — MatchEstágio

Este documento reúne os **8 objetos programáveis** presentes no PostgreSQL (Neon) do projeto **MatchEstágio** para consulta e demonstração:

- **2 Views:** `vw_vagas_abertas_candidato`, `vw_painel_vagas_empresa`
- **2 Triggers:** `trg_candidatura_status` (RN5), `trg_resumo_empresa` (RN3)
- **2 Functions:** `fn_vaga_aceita_inscricao`, `fn_calcular_taxa_match`
- **2 Stored Procedures:** `sp_registrar_candidatura`, `sp_encerrar_vagas_vencidas`

**Onde ver os códigos no repositório:**
- Criação completa do banco (tabelas + triggers + views + functions + procedures): [`db/schema.sql`](../db/schema.sql)
- Migração aditiva aplicada no banco Neon existente: [`db/migrations/002_views_functions_procedures.sql`](../db/migrations/002_views_functions_procedures.sql)

**Onde ver no pgAdmin 4 (conectado ao Neon):**
- `Schemas → public → Views`
- `Schemas → public → Functions`
- `Schemas → public → Procedures`
- `Schemas → public → Tables → candidatura / resumo_duvidas → Triggers`

---

## 1. Views (2)

### 1.1 `vw_vagas_abertas_candidato` — Visão do Candidato
- **Objetivo:** oferecer uma "vitrine" pronta com apenas vagas `ABERTA` dentro do prazo de inscrição (`prazo_inscricao >= CURRENT_DATE` ou nulo), já trazendo nome/setor da empresa, benefícios concatenados, contagem de habilidades exigidas e dias restantes.
- **Benefício:** abstrai múltiplos `JOIN`s/`SELECT`s e protege dados privados da empresa (`cnpj`, `email` e `senha_hash` não ficam expostos).
- **Como testar:**
  ```sql
  SELECT id_vaga, titulo, empresa_nome, modelo_trabalho, valor_bolsa, dias_restantes, beneficios
  FROM vw_vagas_abertas_candidato
  ORDER BY dias_restantes NULLS LAST;
  ```

### 1.2 `vw_painel_vagas_empresa` — Visão da Empresa
- **Objetivo:** consolidar o painel gerencial das vagas de cada empresa, calculando total de candidaturas, quantos candidatos estão em etapas avançadas (`ENTREVISTA` ou `FINALIZADA`), média da `taxa_match` e quantidade de resumos de dúvidas pendentes de resposta oficial.
- **Benefício:** entrega indicadores agregados prontos sem expor dados individuais dos candidatos e mantendo o sigilo da empresa.
- **Como testar:**
  ```sql
  SELECT id_vaga, titulo, status_vaga, total_candidaturas, em_etapa_avancada, media_taxa_match, duvidas_pendentes
  FROM vw_painel_vagas_empresa
  ORDER BY total_candidaturas DESC;
  ```

---

## 2. Triggers (2)

### 2.1 `trg_candidatura_status` (RN5) — `BEFORE UPDATE ON candidatura`
- **Função disparada:** `fn_candidatura_valida_status()`
- **Objetivo:** garantir a regra de negócio **RN5** no próprio banco: uma candidatura só pode avançar para a etapa imediatamente seguinte da sequência `SALVA → APLICADA → TESTES → ENTREVISTA → FINALIZADA`. Pular ou retroceder etapas dispara exceção (`ERRCODE = '23514'`). Também atualiza `data_atualizacao := CURRENT_TIMESTAMP` automaticamente.
- **Como demonstrar (dentro de transação segura com rollback):**
  ```sql
  BEGIN;
  -- Exemplo tentando pular de SALVA para TESTES (deve falhar com erro 23514):
  UPDATE candidatura SET status = 'TESTES' WHERE status = 'SALVA';
  ROLLBACK;
  ```

### 2.2 `trg_resumo_empresa` (RN3) — `BEFORE INSERT OR UPDATE ON resumo_duvidas`
- **Função disparada:** `fn_resumo_valida_empresa()`
- **Objetivo:** garantir a regra de negócio **RN3**: somente a empresa dona da vaga (`vaga.id_empresa`) pode registrar a resposta oficial (`id_empresa_resposta`) em `resumo_duvidas`. Tentativa de outra empresa dispara exceção (`ERRCODE = '23514'`).
- **Como demonstrar (dentro de transação segura com rollback):**
  ```sql
  BEGIN;
  -- Se o id_empresa_resposta for diferente de vaga.id_empresa, o gatilho bloqueia:
  UPDATE resumo_duvidas
     SET resposta_oficial = 'Teste', respondido_em = CURRENT_TIMESTAMP, id_empresa_resposta = 999
   WHERE id_resumo = 1;
  ROLLBACK;
  ```

---

## 3. Functions (2)

### 3.1 `fn_vaga_aceita_inscricao(p_id_vaga INTEGER) RETURNS BOOLEAN`
- **Objetivo:** centralizar a verificação de elegibilidade de uma vaga — retorna `TRUE` apenas se existir, estiver com `status_vaga = 'ABERTA'` e com `prazo_inscricao` nulo ou maior/igual a hoje (`CURRENT_DATE`).
- **Como testar:**
  ```sql
  SELECT id_vaga, titulo, status_vaga, prazo_inscricao, fn_vaga_aceita_inscricao(id_vaga) AS aceita_inscricao
  FROM vaga
  ORDER BY id_vaga;
  ```

### 3.2 `fn_calcular_taxa_match(p_id_candidato INTEGER, p_id_vaga INTEGER) RETURNS NUMERIC(5,2)`
- **Objetivo:** calcular a taxa de compatibilidade (`0.00` a `100.00`) entre um candidato e uma vaga usando os pesos (`peso_match` 1..10) e níveis mínimos (`nivel_minimo` 1..5) definidos em `vaga_habilidade` comparados ao `nivel` do candidato em `candidato_habilidade`.
- **Regra aplicada:** se o candidato atinge `nivel >= nivel_minimo`, ganha o peso integral da habilidade; se possui nível abaixo, ganha crédito proporcional (`peso_match * nivel / nivel_minimo`).
- **Como testar:**
  ```sql
  SELECT v.id_vaga, v.titulo, fn_calcular_taxa_match(1, v.id_vaga) AS match_candidato_1
  FROM vaga v
  WHERE v.status_vaga = 'ABERTA'
  ORDER BY match_candidato_1 DESC;
  ```

---

## 4. Stored Procedures (2)

### 4.1 `sp_registrar_candidatura(p_id_candidato INTEGER, p_id_vaga INTEGER, p_status VARCHAR DEFAULT 'SALVA')`
- **Objetivo:** encapsular o fluxo completo de criação de candidatura no banco:
  1. Valida `p_status` (`SALVA` ou `APLICADA`).
  2. Verifica se o candidato existe.
  3. Reutiliza `fn_vaga_aceita_inscricao(p_id_vaga)` para impedir candidatura em vaga fechada/vencida.
  4. Reutiliza `fn_calcular_taxa_match(p_id_candidato, p_id_vaga)` para preencher `taxa_match`.
  5. Calcula a próxima `posicao_kanban` na coluna do candidato e insere em `candidatura` (respeitando a `RN2`).
- **Como testar (sem sujar o banco, usando `ROLLBACK`):**
  ```sql
  BEGIN;
  CALL sp_registrar_candidatura(1, 4, 'SALVA');
  SELECT * FROM candidatura WHERE id_candidato = 1 AND id_vaga = 4;
  ROLLBACK;
  ```

### 4.2 `sp_encerrar_vagas_vencidas()`
- **Objetivo:** rotina de manutenção que localiza todas as vagas com `status_vaga IN ('ABERTA', 'PAUSADA')` cujo `prazo_inscricao < CURRENT_DATE`, atualiza `status_vaga` para `'ENCERRADA'` e exibe via `RAISE NOTICE` quantas vagas foram encerradas.
- **Como testar (sem alterar dados reais, usando `ROLLBACK`):**
  ```sql
  BEGIN;
  CALL sp_encerrar_vagas_vencidas();
  ROLLBACK;
  ```

---

## Conferência rápida no catálogo do PostgreSQL

```sql
-- 2 Views
SELECT table_name FROM information_schema.views WHERE table_schema = 'public' ORDER BY 1;

-- 2 Triggers
SELECT tgname, tgrelid::regclass AS tabela FROM pg_trigger WHERE NOT tgisinternal ORDER BY 1;

-- Functions (f) e Procedures (p)
SELECT proname, prokind
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND prokind IN ('f', 'p')
ORDER BY prokind, proname;
```
