# Contrato da API – MatchEstágio

Base: `http://localhost:3000`. Corpo em JSON. Rotas protegidas usam o cabeçalho
`Authorization: Bearer <token>` (token devolvido no cadastro e no login).

## Saúde

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/saude` | público | Verifica se a API está online (`{ "ok": true }`) |

## Autenticação

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| POST | `/auth/empresas/cadastro` | público | Cria empresa e já devolve token |
| POST | `/auth/candidatos/cadastro` | público | Cria candidato e já devolve token |
| POST | `/auth/login` | público | Login de empresa ou candidato |
| GET | `/auth/me` | logado | Dados do usuário logado |

**Cadastro de empresa:** `razao_social`, `cnpj` (14 dígitos, aceita máscara), `email`, `senha` (mín. 8), opcionais `setor`, `site`, `descricao`.

**Cadastro de candidato:** `nome`, `email`, `senha` (mín. 8), `curso`, `aceite_lgpd` (deve ser `true`), opcionais `instituicao`, `periodo_atual`, `cidade`, `uf`, `link_perfil`.

**Login:** `{ "email", "senha", "tipo": "EMPRESA" | "CANDIDATO" }` → `{ "token", "usuario": { id, nome, tipo } }`

O token carrega `{ id, tipo }`. Códigos: 201 cadastro, 400 dados inválidos, 401 login inválido, 409 e-mail/CNPJ já cadastrado.

## Habilidades

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/habilidades?categoria=TECNICA\|COMPORTAMENTAL\|IDIOMA` | público | Lista catálogo oficial (categoria opcional) |

## Candidato e Habilidades do Candidato (Frente 2)

Todas as rotas abaixo exigem token de `CANDIDATO`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/candidatos/me` | Retorna perfil completo do candidato + `habilidades` |
| PUT | `/candidatos/me` | Atualização parcial do perfil (`nome`, `email`, `senha`, `curso`, `instituicao`, `periodo_atual`, `cidade`, `uf`, `link_perfil`) |
| DELETE | `/candidatos/me` | Exclui a conta do candidato (LGPD: remove habilidades e candidaturas em cascata; vagas importadas mantêm `id_candidato_importador = NULL`) |
| GET | `/candidatos/me/habilidades` | Lista habilidades do candidato |
| POST | `/candidatos/me/habilidades` | Adiciona habilidade ao perfil: `{ "id_habilidade", "nivel" (1..5), "anos_experiencia" (>= 0, padrão 0) }` |
| PUT / PATCH | `/candidatos/me/habilidades/:id_habilidade` | Atualiza `nivel` (1..5) e/ou `anos_experiencia` (>= 0) |
| DELETE | `/candidatos/me/habilidades/:id_habilidade` | Remove habilidade do perfil do candidato |

> **Observação:** Em `candidato_habilidade`, `nivel` não tem valor padrão no banco e deve ser informado entre `1` e `5` no `POST`.

## Vagas (UC07, Recomendação e Importação)

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/vagas` | público | Só vagas `ABERTA` dentro do prazo |
| GET | `/vagas/recomendadas` | candidato | Motor de recomendação com cálculo de `taxa_match` (0..100) |
| GET | `/vagas/minhas?status=` | empresa | Todas as vagas da empresa logada |
| POST | `/vagas/importar` | candidato | Importa vaga externa com IA (`@google/genai`), criando/reusando empresa `IMPORTADA` |
| GET | `/vagas/:id` | público* | Detalhe (*vaga não aberta só aparece para a empresa dona) |
| POST | `/vagas` | empresa | Cria vaga (`RASCUNHO` ou `ABERTA`) |
| PUT | `/vagas/:id` | empresa dona | Edita campos; `habilidades` e `beneficios` substituem as listas inteiras |
| PATCH | `/vagas/:id/status` | empresa dona | `{ "status": "ABERTA" \| "PAUSADA" \| "ENCERRADA" }` |
| GET | `/vagas/:id/candidaturas` | empresa dona | Lista candidaturas recebidas pela vaga (com perfil/habilidades do candidato e `taxa_match`) |
| GET | `/vagas/:id/resumos-duvidas` | público* | Lista resumos de dúvidas da vaga e respostas oficiais |
| POST | `/vagas/:id/resumos-duvidas` | logado | Gera resumo de dúvidas via IA (`@google/genai`) e salva em `resumo_duvidas` |

**Filtros do `GET /vagas`:** `curso`, `modelo_trabalho` (`PRESENCIAL`/`HIBRIDO`/`REMOTO`), `uf`, `cidade`, `q` (título ou descrição), `habilidades` (ids separados por vírgula), `bolsa_min`, `page`, `limit` (máx. 50).
Resposta: `{ total, page, limit, vagas: [...] }`, mais recentes primeiro.

**Filtros do `GET /vagas/recomendadas`:** `modelo_trabalho`, `uf`, `cidade`, `curso`, `bolsa_min`, `min_match`, `ocultar_candidatadas` (`true`/`false`), `page`, `limit` (máx. 50).
Resposta: `{ total, page, limit, candidato_habilidades_qtd, vagas: [...] }` ordenadas por `taxa_match DESC`. Cada vaga inclui `taxa_match`, `ja_candidatado`, `id_candidatura`, `status_candidatura` e `detalhes_match`.

**Corpo do `POST /vagas`:**
```json
{
  "titulo": "Estágio Backend",
  "descricao": "Atuar no desenvolvimento de APIs.",
  "atividades": "...",
  "curso_desejado": "Ciência da Computação",
  "periodo_minimo": 4,
  "modelo_trabalho": "REMOTO",
  "cidade": "Recife",
  "uf": "PE",
  "carga_horaria_semanal": 30,
  "valor_bolsa": 1500,
  "beneficios": ["VT", "VR"],
  "qtd_vagas": 2,
  "prazo_inscricao": "2026-11-30",
  "status_vaga": "ABERTA",
  "habilidades": [
    { "id_habilidade": 1, "nivel_minimo": 3, "obrigatoria": true, "peso_match": 8 },
    { "id_habilidade": 11 }
  ]
}
```
**Só `titulo` é obrigatório para salvar um RASCUNHO.** Para sair de rascunho (abrir a vaga) é preciso ter `modelo_trabalho`, `curso_desejado` e `prazo_inscricao`; `prazo_inscricao` deve ser hoje ou depois. Datas no formato `AAAA-MM-DD`.

Limites: `carga_horaria_semanal` de 1 a 40, `periodo_minimo` > 0, `valor_bolsa` >= 0, `qtd_vagas` >= 1, `nivel_minimo` de 1 a 5, **`peso_match` inteiro de 1 a 10** (padrão 1). `beneficios` é uma **lista de textos** (tabela `vaga_beneficio`).

**Ciclo de status da vaga:** `RASCUNHO → ABERTA ⇄ PAUSADA → ENCERRADA` (RASCUNHO também pode ir direto para ENCERRADA; ENCERRADA é final e não pode ser editada). Transição inválida devolve `409`.

**Corpo do `POST /vagas/importar`:**
```json
{
  "url_origem": "https://www.linkedin.com/jobs/view/123456",
  "texto_vaga": "Descrição copiada da vaga (opcional se a URL for acessível publicamente)...",
  "plataforma_origem": "LinkedIn",
  "adicionar_kanban": true
}
```
- Usa `@google/genai` (`process.env.GEMINI_API_KEY`) para estruturar empresa, vaga, benefícios e habilidades do catálogo.
- Cria/reusa empresa com `origem_cadastro = 'IMPORTADA'` (sem `cnpj`, `email` ou `senha_hash`) e salva a vaga com `origem = 'EXTERNA'`, `id_candidato_importador`, `plataforma_origem`, `url_origem` (única) e `data_importacao` dentro de uma transação.
- Se `url_origem` já existir no banco, retorna `409`.

## Candidaturas e Kanban (Frente 2)

Todas as rotas abaixo exigem token de `CANDIDATO`.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/candidaturas` | Cria candidatura `{ "id_vaga", "status": "SALVA" \| "APLICADA" }` com cálculo automático de `taxa_match`. RN2: duplicidade retorna `409` |
| GET | `/candidaturas/kanban` | Retorna `{ colunas: { SALVA, APLICADA, TESTES, ENTREVISTA, FINALIZADA }, resumo: { total, por_status } }` |
| GET | `/candidaturas?status=` | Lista candidaturas em formato plano (filtro opcional por status) |
| PATCH | `/candidaturas/:id/mover` | `{ "status"?, "posicao_kanban"? }` — move cartão no Kanban respeitando o gatilho `trg_candidatura_status` (RN5) |
| DELETE | `/candidaturas/:id` | Remove uma candidatura do próprio candidato |

**Status da candidatura (RN5):** `SALVA → APLICADA → TESTES → ENTREVISTA → FINALIZADA`. O gatilho do banco só aceita avançar **para a etapa seguinte** (`trg_candidatura_status`): pular ou voltar etapa devolve `409`, e `data_atualizacao` é preenchida automaticamente. Reordenar dentro da mesma coluna (`posicao_kanban`) é permitido.

## Resumos de Dúvidas com IA e Resposta Oficial (Frente 3)

- `GET /vagas/:id/resumos-duvidas` — lista resumos e respostas oficiais de uma vaga.
- `POST /vagas/:id/resumos-duvidas` — corpo `{ "duvidas": ["pergunta 1", "pergunta 2"] }` (`auth()`). Gera `tema_principal`, `texto_resumo`, `modelo_ia` via Gemini e grava com `qtd_duvidas = duvidas.length` (>= 1).
- `GET /resumos-duvidas/minhas?pendentes=true` — (`auth('EMPRESA')`) lista resumos das vagas da empresa logada.
- `PATCH /resumos-duvidas/:id/responder` — (`auth('EMPRESA')`) corpo `{ "resposta_oficial": "..." }`. Preenche `resposta_oficial`, `respondido_em` e `id_empresa_resposta` em conjunto (`ck_resumo_resposta`). O gatilho `trg_resumo_empresa` (RN3) bloqueia com `403` se a empresa não for a dona da vaga.

## Relatórios SQL (Seção 11 do Documento)

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/relatorios/todas` | público | Executa e retorna todas as 12 consultas SQL da Seção 11 (`dados` + `sql`) |
| GET | `/relatorios/:numero` | público | Executa a consulta `1..12` e retorna `{ numero, titulo, descricao, tabelas, recursos_sql, sql, total_registros, dados }` |

## Tratamento de Erros (PT-BR)

- `400`: Dados inválidos (`ZodError`), JSON malformado, violação de `CHECK` (`23514`), `NOT NULL` (`23502`), referência inválida (`23503`) ou número de relatório fora de `1..12`.
- `401`: Token ausente, inválido ou expirado; credenciais de login inválidas.
- `403`: Perfil sem permissão ou violação da RN3 (empresa não dona da vaga tentando responder resumo).
- `404`: Registro ou rota não encontrada.
- `409`: Violação de unicidade (`23505`: e-mail, CNPJ, `url_origem` duplicada, candidatura duplicada RN2), transição inválida de vaga/Kanban (`23514` RN5), ou registro referenciado em uso (`23503`).
- `422`: Conteúdo da URL externa indisponível para extração sem `texto_vaga`.
- `502` / `503`: Falha na API do Gemini ou `GEMINI_API_KEY` ausente no ambiente.
