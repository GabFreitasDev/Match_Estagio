const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth } = require('../middleware/auth');
const { calcularMatchParaCandidatoEVaga } = require('../services/matchService');

const ETAPAS_KANBAN = ['SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA', 'FINALIZADA'];

const criarCandidaturaSchema = z.object({
  id_vaga: z.number().int().positive(),
  status: z.enum(['SALVA', 'APLICADA']).default('SALVA'),
});

const moverCandidaturaSchema = z
  .object({
    status: z.enum(['SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA', 'FINALIZADA']).optional(),
    posicao_kanban: z.number().int().min(0, 'A posição no Kanban deve ser >= 0.').optional(),
  })
  .refine((d) => d.status !== undefined || d.posicao_kanban !== undefined, {
    message: 'Informe status e/ou posicao_kanban para mover o cartão.',
  });

const SELECT_CANDIDATURA = `
  SELECT k.id_candidatura, k.id_candidato, k.id_vaga, k.status, k.posicao_kanban,
         k.taxa_match, k.data_candidatura, k.data_atualizacao,
         v.titulo AS vaga_titulo,
         v.curso_desejado,
         v.modelo_trabalho,
         v.cidade,
         v.uf,
         v.valor_bolsa,
         v.prazo_inscricao,
         v.status_vaga,
         v.origem,
         v.plataforma_origem,
         v.url_origem,
         e.id_empresa,
         e.razao_social AS empresa_nome
  FROM candidatura k
  JOIN vaga v ON v.id_vaga = k.id_vaga
  JOIN empresa e ON e.id_empresa = v.id_empresa`;

async function buscarCandidaturaCompleta(idCandidatura) {
  const { rows } = await pool.query(
    `${SELECT_CANDIDATURA} WHERE k.id_candidatura = $1`,
    [idCandidatura]
  );
  return rows[0];
}

// ---- Criar candidatura (RN2 garantida pela constraint uq_candidatura) ----
router.post('/', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const d = criarCandidaturaSchema.parse(req.body);

    const { rows: vagaRows } = await pool.query(
      `SELECT id_vaga, status_vaga, prazo_inscricao
       FROM vaga
       WHERE id_vaga = $1`,
      [d.id_vaga]
    );
    const vaga = vagaRows[0];
    if (!vaga) return res.status(404).json({ erro: 'Vaga não encontrada.' });

    const hoje = new Date().toLocaleDateString('en-CA');
    if (
      vaga.status_vaga !== 'ABERTA' ||
      (vaga.prazo_inscricao && String(vaga.prazo_inscricao).slice(0, 10) < hoje)
    ) {
      return res.status(409).json({
        erro: 'Só é possível salvar ou se candidatar a vagas abertas dentro do prazo de inscrição.',
      });
    }

    const match = await calcularMatchParaCandidatoEVaga(pool, req.user.id, d.id_vaga);
    const posRes = await pool.query(
      `SELECT COALESCE(MAX(posicao_kanban), -1) + 1 AS prox
       FROM candidatura
       WHERE id_candidato = $1 AND status = $2`,
      [req.user.id, d.status]
    );

    const { rows } = await pool.query(
      `INSERT INTO candidatura (id_candidato, id_vaga, status, posicao_kanban, taxa_match)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_candidatura`,
      [req.user.id, d.id_vaga, d.status, posRes.rows[0].prox, match ? match.taxa_match : null]
    );

    res.status(201).json(await buscarCandidaturaCompleta(rows[0].id_candidatura));
  } catch (e) { next(e); }
});

// ---- Painel Kanban do candidato agrupado por coluna ----
router.get('/kanban', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `${SELECT_CANDIDATURA}
       WHERE k.id_candidato = $1
       ORDER BY k.posicao_kanban ASC, k.data_atualizacao DESC`,
      [req.user.id]
    );

    const colunas = {
      SALVA: [],
      APLICADA: [],
      TESTES: [],
      ENTREVISTA: [],
      FINALIZADA: [],
    };
    for (const item of rows) {
      if (colunas[item.status]) {
        colunas[item.status].push(item);
      }
    }

    const por_status = {};
    for (const etapa of ETAPAS_KANBAN) {
      por_status[etapa] = colunas[etapa].length;
    }

    res.json({
      colunas,
      resumo: {
        total: rows.length,
        por_status,
      },
    });
  } catch (e) { next(e); }
});

// ---- Listagem plana de candidaturas do candidato ----
router.get('/', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const params = [req.user.id];
    let extra = '';
    if (req.query.status) {
      const status = z.enum(['SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA', 'FINALIZADA']).parse(
        String(req.query.status).toUpperCase()
      );
      params.push(status);
      extra = ' AND k.status = $2';
    }
    const { rows } = await pool.query(
      `${SELECT_CANDIDATURA}
       WHERE k.id_candidato = $1${extra}
       ORDER BY k.data_atualizacao DESC, k.id_candidatura DESC`,
      params
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// ---- Mover cartão no Kanban (respeitando o gatilho RN5 no PostgreSQL) ----
router.patch('/:id(\\d+)/mover', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const d = moverCandidaturaSchema.parse(req.body);
    const { rows: atualRows } = await pool.query(
      `SELECT id_candidatura, id_candidato, id_vaga, status, posicao_kanban
       FROM candidatura
       WHERE id_candidatura = $1`,
      [req.params.id]
    );
    const atual = atualRows[0];
    if (!atual) return res.status(404).json({ erro: 'Candidatura não encontrada.' });
    if (atual.id_candidato !== req.user.id) {
      return res.status(403).json({ erro: 'Esta candidatura pertence a outro candidato.' });
    }

    const novoStatus = d.status ?? atual.status;
    let novaPosicao = d.posicao_kanban;
    if (novaPosicao === undefined) {
      if (novoStatus !== atual.status) {
        const posRes = await pool.query(
          `SELECT COALESCE(MAX(posicao_kanban), -1) + 1 AS prox
           FROM candidatura
           WHERE id_candidato = $1 AND status = $2`,
          [req.user.id, novoStatus]
        );
        novaPosicao = posRes.rows[0].prox;
      } else {
        novaPosicao = atual.posicao_kanban;
      }
    }

    // O gatilho trg_candidatura_status (RN5) valida a transição sequencial e atualiza data_atualizacao
    await pool.query(
      `UPDATE candidatura
       SET status = $1::varchar, posicao_kanban = $2
       WHERE id_candidatura = $3`,
      [novoStatus, novaPosicao, atual.id_candidatura]
    );

    res.json(await buscarCandidaturaCompleta(atual.id_candidatura));
  } catch (e) { next(e); }
});

// ---- Remover candidatura do próprio candidato ----
router.delete('/:id(\\d+)', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id_candidatura, id_candidato FROM candidatura WHERE id_candidatura = $1',
      [req.params.id]
    );
    const atual = rows[0];
    if (!atual) return res.status(404).json({ erro: 'Candidatura não encontrada.' });
    if (atual.id_candidato !== req.user.id) {
      return res.status(403).json({ erro: 'Esta candidatura pertence a outro candidato.' });
    }

    await pool.query('DELETE FROM candidatura WHERE id_candidatura = $1', [atual.id_candidatura]);
    res.json({ mensagem: 'Candidatura removida com sucesso.' });
  } catch (e) { next(e); }
});

module.exports = router;
