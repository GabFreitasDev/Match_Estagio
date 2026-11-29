# Atualizar o banco para o Modelo Relacional v2 (corrigido) pelo pgAdmin 4

Quem executa: **Frente 1**, uma única vez, no banco compartilhado (Neon).
Arquivo: `db/migrations/001_modelo_relacional_v2_corrigido.sql`

## Antes de começar
1. Avise o grupo: durante alguns minutos o banco ficará em atualização.
2. Faça um backup (opcional, mas recomendado): no pgAdmin, botão direito no banco → **Backup...** → Filename `backup_antes_migracao.backup`, Format `Custom` → **Backup**. No Neon também é possível criar uma branch do banco antes.

## Passo a passo
1. Abra o pgAdmin e conecte ao servidor do Neon (veja `ONBOARDING.md`, seção pgAdmin).
2. Expanda **Servers → (seu servidor) → Databases** e clique no banco (`neondb`).
3. Menu **Tools → Query Tool**.
4. Clique no ícone de pasta (**Open File**) e escolha `001_modelo_relacional_v2_corrigido.sql`.
5. **Não selecione nenhum trecho** do texto (se houver seleção, o pgAdmin executa só ela). Clique uma vez dentro do editor.
6. Aperte **F5** (ou o botão ▶ Execute/Refresh).
7. Em *Messages*, procure o aviso `NOTICE: ... vaga(s) voltaram para RASCUNHO`, se existir: é normal, significa que havia vaga publicada sem curso, modelo ou prazo.
8. Em *Data Output* deve aparecer a lista de **9 tabelas**: candidato, candidato_habilidade, candidatura, empresa, habilidade, resumo_duvidas, vaga, vaga_beneficio, vaga_habilidade.
9. Na árvore à esquerda, botão direito em **Tables → Refresh** e confira que `alerta` e `duvida` sumiram e `vaga_beneficio` apareceu.

## Se der erro
O script roda dentro de uma transação: nada é alterado se falhar. No Query Tool execute:
```sql
ROLLBACK;
```
Depois leia a mensagem de erro (aba *Messages*) e me mande. Não rode o script de novo antes de entender o erro. Se aparecer "Migração já aplicada", a atualização já foi feita.

## Conferir se ficou certo
```sql
-- 9 tabelas
SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';
-- gatilhos (devem ser 2)
SELECT tgname FROM pg_trigger WHERE NOT tgisinternal;
-- restrições novas
SELECT conname FROM pg_constraint WHERE conrelid = 'vaga'::regclass AND contype = 'c' ORDER BY 1;
-- status da candidatura convertidos
SELECT status, count(*) FROM candidatura GROUP BY status;
```
Para ver o diagrama: botão direito no banco → **ERD For Database**.

## Depois
1. Suba o código atualizado no repositório e avise o grupo para fazer `git pull`, `npm install` e reiniciar a API.
2. As Frentes 2 e 4 precisam saber das mudanças (veja `docs/API.md`): sem as tabelas `duvida` e `alerta`, novos status de candidatura, peso de 1 a 10.
