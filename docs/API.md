# Contrato da API – Frente 1

Base: `http://localhost:3000`. Corpo em JSON. Rotas protegidas usam o cabeçalho
`Authorization: Bearer <token>` (token devolvido no cadastro e no login).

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

| Método | Rota | Descrição |
|---|---|---|
| GET | `/habilidades?categoria=TECNICA\|COMPORTAMENTAL\|IDIOMA` | Lista (categoria opcional) |

## Vagas (UC07)

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/vagas` | público | Só vagas ABERTAS dentro do prazo |
| GET | `/vagas/minhas?status=` | empresa | Todas as vagas da empresa |
| GET | `/vagas/:id` | público* | Detalhe (*vaga não aberta só aparece para a empresa dona) |
| POST | `/vagas` | empresa | Cria vaga (rascunho ou já aberta) |
| PUT | `/vagas/:id` | empresa dona | Edita campos; `habilidades` substitui a lista inteira |
| PATCH | `/vagas/:id/status` | empresa dona | `{ "status": "ABERTA" \| "PAUSADA" \| "ENCERRADA" }` |

**Filtros do `GET /vagas`:** `curso`, `modelo_trabalho` (PRESENCIAL/HIBRIDO/REMOTO), `uf`, `cidade`, `q` (título ou descrição), `habilidades` (ids separados por vírgula, basta uma bater), `bolsa_min`, `page`, `limit` (máx. 50).
Resposta: `{ total, page, limit, vagas: [...] }`, mais recentes primeiro.

**Corpo do `POST /vagas`:**
```json
{
  "titulo": "Estágio Backend",
  "descricao": "Atuar no desenvolvimento de APIs.",
  "atividades": "...",
  "curso_desejado": "Ciência da Computação",
  "periodo_minimo": 4,
  "modelo_trabalho": "REMOTO",
  "cidade": "Recife", "uf": "PE",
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

Limites: `carga_horaria_semanal` de 1 a 40, `periodo_minimo` > 0, `valor_bolsa` >= 0, `qtd_vagas` >= 1, `nivel_minimo` de 1 a 5, **`peso_match` inteiro de 1 a 10** (padrão 1). `beneficios` é uma **lista de textos** (tabela `vaga_beneficio`); no `PUT`, `beneficios` e `habilidades` substituem a lista inteira.

**Ciclo de status da vaga:** `RASCUNHO → ABERTA ⇄ PAUSADA → ENCERRADA` (RASCUNHO também pode ir direto para ENCERRADA; ENCERRADA é final e não pode ser editada). Transição inválida devolve 409. Ao abrir pela primeira vez, `data_publicacao` é preenchida. Vaga publicada não pode perder `modelo_trabalho`, `curso_desejado` nem `prazo_inscricao`.

**Objeto de vaga:** todos os campos da tabela `vaga` + `empresa_nome` + `beneficios: ["VT", "VR"]` + `habilidades: [{ id_habilidade, nome, categoria, nivel_minimo, obrigatoria, peso_match }]`. Datas vêm como `AAAA-MM-DD` e valores numéricos como número.

## Para a Frente 2 (recomendação e candidatura)
- `vaga_habilidade` traz `obrigatoria` e `peso_match` (1 a 10) para o cálculo de `taxa_match`; `candidato_habilidade` (nível 1 a 5 e anos de experiência) fica com a Frente 2. **Não há valor padrão para `nivel`:** informe sempre.
- **Status da candidatura:** `SALVA → APLICADA → TESTES → ENTREVISTA → FINALIZADA`. O banco só aceita avançar **para a etapa seguinte** (gatilho `trg_candidatura_status`): pular ou voltar etapa gera erro, e `data_atualizacao` é preenchida automaticamente. Mover o cartão dentro da mesma coluna (mudar `posicao_kanban`) é permitido.
- Candidatura única por vaga: restrição `uq_candidatura (id_candidato, id_vaga)`.
- `taxa_match` é um número de 0 a 100 (nulo até ser calculado).

## Para a Frente 4 (IA, fórum, importação)
- O modelo **não tem mais as tabelas `duvida` e `alerta`**. Só existe `resumo_duvidas` (resumo gerado pela IA + resposta oficial da empresa).
- Em `resumo_duvidas` são obrigatórios `tema_principal`, `modelo_ia` e `qtd_duvidas` (>= 1). A resposta é preenchida em bloco: `resposta_oficial`, `respondido_em` e `id_empresa_resposta` juntos, e a empresa deve ser a **dona da vaga** (gatilho `trg_resumo_empresa`).
- Vaga **EXTERNA**: exige `plataforma_origem`, `url_origem` (única) e `data_importacao`, e a empresa deve existir (use `origem_cadastro = 'IMPORTADA'`, sem cnpj/email/senha). Vaga INTERNA não pode ter esses campos.
