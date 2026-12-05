const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth } = require('../middleware/auth');

const responderSchema = z.object({
  resposta_oficial: z
    .string()
    .trim()
    .min(3, 'A resposta oficial deve ter ao menos 3 caracteres.')
    .max(5000),
});

// ---- Lista resumos das vagas pertencentes à empresa logada ----
router.get('/minhas', auth('EMPRESA'), async (req, res, next) => {
  try {
    const pendentes = String(req.query.pendentes).toLowerCase() === 'true';
    const filtroPendente = pendentes ? ' AND r.resposta_oficial IS NULL' : '';

    const { rows } = await pool.query(
      `SELECT r.id_resumo, r.id_vaga, v.titulo AS vaga_titulo, v.status_vaga,
              r.id_empresa_resposta, e.razao_social AS empresa_resposta_nome,
              r.texto_resumo, r.tema_principal, r.qtd_duvidas, r.modelo_ia,
              r.gerado_em, r.resposta_oficial, r.respondido_em
       FROM resumo_duvidas r
       JOIN vaga v ON v.id_vaga = r.id_vaga
       LEFT JOIN empresa e ON e.id_empresa = r.id_empresa_resposta
       WHERE v.id_empresa = $1${filtroPendente}
       ORDER BY (r.resposta_oficial IS NULL) DESC, r.gerado_em DESC, r.id_resumo DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// ---- Resposta oficial da empresa dona da vaga (respeitando RN3 e ck_resumo_resposta) ----
router.patch('/:id(\\d+)/responder', auth('EMPRESA'), async (req, res, next) => {
  try {
    const d = responderSchema.parse(req.body);

    const { rows: existe } = await pool.query(
      'SELECT id_resumo FROM resumo_duvidas WHERE id_resumo = $1',
      [req.params.id]
    );
    if (!existe[0]) {
      return res.status(404).json({ erro: 'Resumo de dúvidas não encontrado.' });
    }

    // Preenche resposta_oficial, respondido_em e id_empresa_resposta juntos (ck_resumo_resposta).
    // O gatilho trg_resumo_empresa (RN3) bloqueia se a empresa logada não for a dona da vaga.
    const { rows } = await pool.query(
      `UPDATE resumo_duvidas
       SET resposta_oficial = $1,
           respondido_em = CURRENT_TIMESTAMP,
           id_empresa_resposta = $2
       WHERE id_resumo = $3
       RETURNING id_resumo, id_vaga, id_empresa_resposta, texto_resumo, tema_principal,
                 qtd_duvidas, modelo_ia, gerado_em, resposta_oficial, respondido_em`,
      [d.resposta_oficial, req.user.id, req.params.id]
    );

    res.json(rows[0]);
  } catch (e) { next(e); }
});

module.exports = router;
