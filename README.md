# MatchEstágio

Plataforma web completa para aproximar **estudantes (candidatos)** e **empresas** na busca e gestão de vagas de estágio, com motor de recomendação por habilidades (`taxa_match`), painel Kanban com regras de progressão, importação de vagas externas e sumarização de dúvidas com IA (**Gemini**) e painel ao vivo das **12 consultas SQL** do projeto.

- **Back-end:** Node.js + Express + PostgreSQL (banco compartilhado no Neon) + `@google/genai`
- **Front-end:** React + Vite + TypeScript + Tailwind CSS (`frontend/`)

---

## Pré-requisitos

- **Node.js 18+** (recomendado LTS) e **npm**
- URL de conexão do PostgreSQL compartilhado no Neon (`DATABASE_URL`)
- Chave da API Gemini (`GEMINI_API_KEY`) para importação de vagas externas e resumo de dúvidas

> **Importante sobre o banco compartilhado (Neon):**
> - **Não rode `npm run db:init`** nem `npm run db:reset` — as 9 tabelas, constraints e gatilhos (`RN2`, `RN3` e `RN5`) já existem no banco compartilhado.
> - **Nunca commite o arquivo `.env`** nem compartilhe sua `DATABASE_URL` ou `GEMINI_API_KEY`.
> - Nos testes, **não cadastre dados pessoais reais**.

---

## 1. Configuração das variáveis de ambiente

### Back-end (raiz do projeto)

1. Copie `.env.example` para `.env`:
   - **Windows (PowerShell):**
     ```powershell
     copy .env.example .env
     ```
   - **Mac / Linux:**
     ```bash
     cp .env.example .env
     ```
2. Abra o `.env` e preencha:
   - `PORT=3000`
   - `DATABASE_URL=...` (string completa do Neon; se ocorrer erro envolvendo `channel_binding`, remova `&channel_binding=require` do final)
   - `JWT_SECRET=...` (qualquer texto longo e aleatório)
   - `JWT_EXPIRES_IN=8h`
   - `GEMINI_API_KEY=...` (sua chave do Google AI Studio)
   - `GEMINI_MODEL=gemini-3.5-flash-lite` *(opcional — se não for informado, o padrão no código é `gemini-3.5-flash-lite`)*

### Front-end (`frontend/` — opcional)

Por padrão, o front-end já aponta para `http://localhost:3000`. Caso queira usar outra URL de API, copie `frontend/.env.example` para `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000
```

---

## 2. Instalação e execução local

Você precisa de **dois terminais** abertos simultaneamente (um para o back-end e outro para o front-end).

### Terminal 1 — Back-end (API na porta 3000)

```bash
npm install
npm run dev
```

Para conferir se subiu e conectou ao Neon:
- Abra `http://localhost:3000/saude` (deve retornar `{"ok":true}`)
- Abra `http://localhost:3000/habilidades` (deve listar as 30 habilidades cadastradas)

### Terminal 2 — Front-end (React + Vite na porta 5173)

```bash
cd frontend
npm install
npm run dev
```

Depois, abra no navegador:
- **`http://127.0.0.1:5173`** (ou `http://localhost:5173`)

---

## 3. Guia de utilização da plataforma

### Acesso e Cadastro (`/entrar` e `/cadastro`)
- **Candidato:** preenche dados acadêmicos, define senha (mín. 8 caracteres) e marca obrigatoriamente o **aceite dos termos da LGPD**.
- **Empresa:** informa razão social, CNPJ (14 dígitos), e-mail corporativo e senha.

### Área do Candidato
- **Vagas (`/vagas`):** listagem pública de vagas `ABERTA` dentro do prazo com filtros por palavra-chave, curso, modelo (`PRESENCIAL`/`HIBRIDO`/`REMOTO`), bolsa mínima, cidade, UF e habilidade. Logado como candidato, a aba **Recomendadas (% match)** ordena as vagas pela compatibilidade calculada pelo `matchService` (0 a 100%).
- **Detalhes da Vaga (`/vagas/:id`):** exibe descrição, atividades, benefícios, requisitos com `peso_match` (1 a 10), ações de salvar/candidatar-se e a seção **Resumos de Dúvidas (IA)**, onde usuários logados podem enviar perguntas para a IA gerar um resumo.
- **Kanban (`/kanban`):** organiza candidaturas nas 5 etapas sequenciais:
  `Salva → Aplicada → Testes → Entrevista → Finalizada`
  - **Regra RN5:** o banco bloqueia pular etapas ou retroceder de coluna; só é permitido avançar para a etapa imediatamente seguinte ou reordenar cartões dentro da mesma coluna.
  - **Regra RN2:** não é possível criar duas candidaturas para a mesma vaga.
- **Importar Vaga Externa (`/importar`):** recebe a URL (e opcionalmente o texto) de uma vaga externa; a IA extrai os dados estruturados, cria ou reutiliza uma empresa `IMPORTADA` (sem CNPJ/e-mail/senha) e salva a vaga como `EXTERNA` em transação.
- **Meu Perfil (`/perfil`):** edição de dados cadastrais, CRUD completo das habilidades do candidato (nível 1 a 5 e anos de experiência) e exclusão de conta conforme a LGPD.

### Área da Empresa
- **Minhas Vagas (`/empresa/vagas`):** criação e edição de vagas em `RASCUNHO` (apenas `titulo` obrigatório) ou publicação (`ABERTA`, exigindo `modelo_trabalho`, `curso_desejado` e `prazo_inscricao`), gestão de benefícios (`vaga_beneficio`), habilidades com `peso_match` (1 a 10), e transições de status (`RASCUNHO → ABERTA ⇄ PAUSADA → ENCERRADA`).
- **Candidatos por Vaga (`/empresa/vagas/:id/candidaturas`):** lista estudantes inscritos naquela vaga ranqueados por `taxa_match`, com filtro por etapa do Kanban e competências declaradas.
- **Central de Dúvidas (`/empresa/duvidas`):** lista resumos gerados pela IA para as vagas da empresa e permite publicar a **resposta oficial** (gatilho `RN3`: apenas a empresa dona da vaga pode responder).

### Painel de Relatórios SQL (`/relatorios`)
- Executa ao vivo no PostgreSQL (Neon) as **12 consultas SQL exatas** da Seção 11 do documento do projeto (`/relatorios/todas` e `/relatorios/:numero`).
- Cada card exibe os dados atualizados, tabelas e recursos SQL utilizados e um botão **Ver SQL** para inspecionar e copiar a query PostgreSQL original.

---

## 4. Estrutura do repositório

```text
db/
  schema.sql                     Esquema completo (9 tabelas, CHECKs, gatilhos RN2/RN3/RN5, índices)
  migrations/                    Scripts incrementais para bancos existentes
scripts/
  check-db.js                    Testa a conexão com o PostgreSQL/Neon
  init-db.js                     Criação do schema (uso único em banco vazio)
  seed.js                        Carga de dados fictícios de demonstração
src/
  app.js                         Configuração do Express, CORS e rotas
  server.js                      Inicialização da API (dotenv + porta)
  db.js                          Pool de conexão PostgreSQL
  middleware/
    auth.js                      JWT: auth('EMPRESA'|'CANDIDATO') e authOpcional
    errorHandler.js              Tratamento centralizado (Zod e erros Postgres 23505/23514/P0001)
  services/
    matchService.js              Cálculo de taxa_match (0..100) e recomendações
    iaService.js                 Integração @google/genai (importação e resumo de dúvidas)
  routes/
    auth.js                      Cadastro e login de empresas/candidatos
    habilidades.js               Catálogo de habilidades
    candidatos.js                Perfil, habilidades do candidato e exclusão LGPD
    vagas.js                     CRUD de vagas, recomendação, importação IA, candidaturas e resumos
    candidaturas.js              Kanban (5 colunas, RN2 e RN5)
    resumosDuvidas.js            Central de dúvidas da empresa (RN3)
    relatorios.js                As 12 consultas SQL da Seção 11
frontend/
  src/                           Aplicação React + Vite + TypeScript + Tailwind CSS
docs/
  API.md                         Contrato completo de rotas, payloads e códigos de erro
  ONBOARDING.md                  Passo a passo de conexão e solução de problemas comuns
  ATUALIZAR_BANCO_PGADMIN.md     Guia da migração no pgAdmin 4
```

---

## Scripts úteis (raiz)

- `npm run dev` — sobe a API com `--watch`
- `npm start` — sobe a API em modo normal
- `node scripts/check-db.js` — valida a conexão com o Neon

Mais detalhes de contrato e payloads em [`docs/API.md`](docs/API.md) e solução de problemas em [`docs/ONBOARDING.md`](docs/ONBOARDING.md).
