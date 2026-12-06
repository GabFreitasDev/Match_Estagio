const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const pool = require('../db');
const { auth } = require('../middleware/auth');

const CAMPOS_PERFIL = ['nome', 'email', 'curso', 'instituicao', 'periodo_atual', 'cidade', 'uf', 'link_perfil'];

const atualizarPerfilSchema = z.object({
  nome: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().max(255).transform((s) => s.toLowerCase()).optional(),
  senha: z.string().min(8, 'A senha deve ter ao menos 8 caracteres.').max(72).optional(),
  curso: z.string().trim().min(2).max(100).optional(),
  instituicao: z.string().trim().max(150).nullish(),
  periodo_atual: z.number().int().min(1).nullish(),
  cidade: z.string().trim().max(100).nullish(),
  uf: z.string().trim().length(2).transform((s) => s.toUpperCase()).nullish(),
  link_perfil: z.string().trim().max(255).nullish(),
});

const adicionarHabilidadeSchema = z.object({
  id_habilidade: z.number().int().positive(),
  nivel: z.number().int().min(1, 'O nível deve ser entre 1 e 5.').max(5, 'O nível deve ser entre 1 e 5.'),
  anos_experiencia: z.number().min(0, 'Anos de experiência não pode ser negativo.').max(99.9).default(0),
});

const atualizarHabilidadeSchema = z
  .object({
    nivel: z.number().int().min(1, 'O nível deve ser entre 1 e 5.').max(5, 'O nível deve ser entre 1 e 5.').optional(),
    anos_experiencia: z.number().min(0, 'Anos de experiência não pode ser negativo.').max(99.9).optional(),
  })
  .refine((d) => d.nivel !== undefined || d.anos_experiencia !== undefined, {
    message: 'Informe nivel e/ou anos_experiencia para atualizar.',
  });

async function buscarHabilidadesCandidato(idCandidato) {
  const { rows } = await pool.query(
    `SELECT ch.id_habilidade, h.nome, h.categoria, ch.nivel, ch.anos_experiencia
     FROM candidato_habilidade ch
     JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
     WHERE ch.id_candidato = $1
     ORDER BY h.categoria, h.nome`,
    [idCandidato]
  );
  return rows;
}

async function buscarCandidatoCompleto(idCandidato) {
  const { rows } = await pool.query(
    `SELECT id_candidato, nome, email, curso, instituicao, periodo_atual, cidade, uf, link_perfil, aceite_lgpd
     FROM candidato
     WHERE id_candidato = $1`,
    [idCandidato]
  );
  if (!rows[0]) return null;
  const habilidades = await buscarHabilidadesCandidato(idCandidato);
  return { ...rows[0], habilidades };
}

// ---- Perfil do candidato logado ----
router.get('/me', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const candidato = await buscarCandidatoCompleto(req.user.id);
    if (!candidato) return res.status(404).json({ erro: 'Candidato não encontrado.' });
    res.json(candidato);
  } catch (e) { next(e); }
});

router.put('/me', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const d = atualizarPerfilSchema.parse(req.body);
    const sets = [];
    const vals = [];

    for (const c of CAMPOS_PERFIL) {
      if (d[c] !== undefined) {
        vals.push(d[c]);
        sets.push(`${c} = $${vals.length}`);
      }
    }
    if (d.senha !== undefined) {
      const hash = await bcrypt.hash(d.senha, 10);
      vals.push(hash);
      sets.push(`senha_hash = $${vals.length}`);
    }

    if (!sets.length) {
      return res.status(400).json({ erro: 'Nenhum campo para atualizar.' });
    }

    vals.push(req.user.id);
    const { rowCount } = await pool.query(
      `UPDATE candidato SET ${sets.join(', ')} WHERE id_candidato = $${vals.length}`,
      vals
    );
    if (!rowCount) return res.status(404).json({ erro: 'Candidato não encontrado.' });

    res.json(await buscarCandidatoCompleto(req.user.id));
  } catch (e) { next(e); }
});

// Exclusão da conta (LGPD): remove habilidades e candidaturas em cascata e anonimiza importações (SET NULL)
router.delete('/me', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM candidato WHERE id_candidato = $1',
      [req.user.id]
    );
    if (!rowCount) return res.status(404).json({ erro: 'Candidato não encontrado.' });
    res.json({ mensagem: 'Conta excluída com sucesso.' });
  } catch (e) { next(e); }
});

// ---- CRUD de candidato_habilidade ----
router.get('/me/habilidades', auth('CANDIDATO'), async (req, res, next) => {
  try {
    res.json(await buscarHabilidadesCandidato(req.user.id));
  } catch (e) { next(e); }
});

router.post('/me/habilidades', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const d = adicionarHabilidadeSchema.parse(req.body);
    await pool.query(
      `INSERT INTO candidato_habilidade (id_candidato, id_habilidade, nivel, anos_experiencia)
       VALUES ($1, $2, $3, $4)`,
      [req.user.id, d.id_habilidade, d.nivel, d.anos_experiencia]
    );
    const { rows } = await pool.query(
      `SELECT ch.id_habilidade, h.nome, h.categoria, ch.nivel, ch.anos_experiencia
       FROM candidato_habilidade ch
       JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
       WHERE ch.id_candidato = $1 AND ch.id_habilidade = $2`,
      [req.user.id, d.id_habilidade]
    );
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

async function atualizarHabilidadeCandidato(req, res, next) {
  try {
    const idHabilidade = Number(req.params.id_habilidade);
    const d = atualizarHabilidadeSchema.parse(req.body);
    const sets = [];
    const vals = [];

    if (d.nivel !== undefined) {
      vals.push(d.nivel);
      sets.push(`nivel = $${vals.length}`);
    }
    if (d.anos_experiencia !== undefined) {
      vals.push(d.anos_experiencia);
      sets.push(`anos_experiencia = $${vals.length}`);
    }

    vals.push(req.user.id, idHabilidade);
    const { rowCount } = await pool.query(
      `UPDATE candidato_habilidade
       SET ${sets.join(', ')}
       WHERE id_candidato = $${vals.length - 1} AND id_habilidade = $${vals.length}`,
      vals
    );
    if (!rowCount) {
      return res.status(404).json({ erro: 'Habilidade não encontrada no perfil do candidato.' });
    }

    const { rows } = await pool.query(
      `SELECT ch.id_habilidade, h.nome, h.categoria, ch.nivel, ch.anos_experiencia
       FROM candidato_habilidade ch
       JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
       WHERE ch.id_candidato = $1 AND ch.id_habilidade = $2`,
      [req.user.id, idHabilidade]
    );
    res.json(rows[0]);
  } catch (e) { next(e); }
}

router.put('/me/habilidades/:id_habilidade(\\d+)', auth('CANDIDATO'), atualizarHabilidadeCandidato);
router.patch('/me/habilidades/:id_habilidade(\\d+)', auth('CANDIDATO'), atualizarHabilidadeCandidato);

router.delete('/me/habilidades/:id_habilidade(\\d+)', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const idHabilidade = Number(req.params.id_habilidade);
    const { rowCount } = await pool.query(
      `DELETE FROM candidato_habilidade
       WHERE id_candidato = $1 AND id_habilidade = $2`,
      [req.user.id, idHabilidade]
    );
    if (!rowCount) {
      return res.status(404).json({ erro: 'Habilidade não encontrada no perfil do candidato.' });
    }
    res.json({ mensagem: 'Habilidade removida do perfil com sucesso.' });
  } catch (e) { next(e); }
});

module.exports = router;
