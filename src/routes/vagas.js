const router = require('express').Router();
const { z } = require('zod');
const pool = require('../db');
const { auth, authOpcional } = require('../middleware/auth');
const { recomendarVagas, calcularMatchParaCandidatoEVaga } = require('../services/matchService');
const { obterTextoUrl, extrairVagaExterna, resumirDuvidas } = require('../services/iaService');

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato AAAA-MM-DD.');

const habilidadeVaga = z.object({
  id_habilidade: z.number().int().positive(),
  nivel_minimo: z.number().int().min(1).max(5).default(1),
  obrigatoria: z.boolean().default(false),
  peso_match: z.number().int().min(1).max(10).default(1),
});

// Só o título é obrigatório para salvar um RASCUNHO.
// Para sair de rascunho: modelo_trabalho, curso_desejado e prazo_inscricao (UC07).
const vagaSchema = z.object({
  titulo: z.string().min(3).max(200),
  descricao: z.string().nullish(),
  atividades: z.string().nullish(),
  curso_desejado: z.string().max(100).nullish(),
  periodo_minimo: z.number().int().min(1).nullish(),
  modelo_trabalho: z.enum(['PRESENCIAL', 'HIBRIDO', 'REMOTO']).nullish(),
  cidade: z.string().max(100).nullish(),
  uf: z.string().length(2).transform((s) => s.toUpperCase()).nullish(),
  carga_horaria_semanal: z.number().int().min(1).max(40).nullish(),
  valor_bolsa: z.number().min(0).nullish(),
  qtd_vagas: z.number().int().min(1).default(1),
  prazo_inscricao: data.nullish(),
  status_vaga: z.enum(['RASCUNHO', 'ABERTA']).optional(),
  beneficios: z.array(z.string().trim().min(1).max(100)).optional(),
  habilidades: z.array(habilidadeVaga).optional(),
});

const importarVagaSchema = z.object({
  url_origem: z.string().trim().url('Informe uma URL válida para importar a vaga.').max(2048),
  texto_vaga: z.string().trim().min(20, 'O texto da vaga deve ter ao menos 20 caracteres.').max(20000).optional(),
  plataforma_origem: z.string().trim().min(1).max(50).optional(),
  adicionar_kanban: z.boolean().optional().default(false),
});

const gerarResumoSchema = z.object({
  duvidas: z
    .array(z.string().trim().min(3, 'Cada dúvida deve ter ao menos 3 caracteres.').max(1000))
    .min(1, 'Envie pelo menos uma dúvida para resumir.')
    .max(50, 'Máximo de 50 dúvidas por resumo.'),
});

const CAMPOS = [
  'titulo', 'descricao', 'atividades', 'curso_desejado', 'periodo_minimo', 'modelo_trabalho',
  'cidade', 'uf', 'carga_horaria_semanal', 'valor_bolsa', 'qtd_vagas', 'prazo_inscricao',
];

// Campos obrigatórios para uma vaga INTERNA sair de RASCUNHO
const OBRIGATORIOS_PUBLICAR = ['modelo_trabalho', 'curso_desejado', 'prazo_inscricao'];

// RASCUNHO -> ABERTA <-> PAUSADA -> ENCERRADA (final)
const TRANSICOES = {
  RASCUNHO: ['ABERTA', 'ENCERRADA'],
  ABERTA: ['PAUSADA', 'ENCERRADA'],
  PAUSADA: ['ABERTA', 'ENCERRADA'],
  ENCERRADA: [],
};

const hoje = () => new Date().toLocaleDateString('en-CA');

const SELECT_VAGA = `
  SELECT v.*, e.razao_social AS empresa_nome,
    (SELECT COALESCE(json_agg(b.beneficio ORDER BY b.beneficio), '[]'::json)
       FROM vaga_beneficio b WHERE b.id_vaga = v.id_vaga) AS beneficios,
    (SELECT COALESCE(json_agg(json_build_object(
        'id_habilidade', h.id_habilidade, 'nome', h.nome, 'categoria', h.categoria,
        'nivel_minimo', vh.nivel_minimo, 'obrigatoria', vh.obrigatoria, 'peso_match', vh.peso_match
      ) ORDER BY h.nome), '[]'::json)
     FROM vaga_habilidade vh JOIN habilidade h USING (id_habilidade)
     WHERE vh.id_vaga = v.id_vaga) AS habilidades
  FROM vaga v JOIN empresa e USING (id_empresa)`;

async function salvarHabilidades(client, idVaga, lista) {
  await client.query('DELETE FROM vaga_habilidade WHERE id_vaga = $1', [idVaga]);
  const vistos = new Set();
  for (const h of lista) {
    if (vistos.has(h.id_habilidade)) continue;
    vistos.add(h.id_habilidade);
    await client.query(
      `INSERT INTO vaga_habilidade (id_vaga, id_habilidade, nivel_minimo, obrigatoria, peso_match)
       VALUES ($1,$2,$3,$4,$5)`,
      [idVaga, h.id_habilidade, h.nivel_minimo, h.obrigatoria, h.peso_match]
    );
  }
}

async function salvarBeneficios(client, idVaga, lista) {
  await client.query('DELETE FROM vaga_beneficio WHERE id_vaga = $1', [idVaga]);
  for (const b of new Set(lista)) {
    await client.query('INSERT INTO vaga_beneficio (id_vaga, beneficio) VALUES ($1,$2)', [idVaga, b]);
  }
}

const faltandoParaPublicar = (v) => OBRIGATORIOS_PUBLICAR.filter((c) => !v[c]);
const prazoValidoParaAbrir = (prazo) => prazo && String(prazo).slice(0, 10) >= hoje();
const erroPublicar = (faltam) => `Para sair de rascunho, preencha: ${faltam.join(', ')}.`;

async function buscarVaga(id) {
  const { rows } = await pool.query(`${SELECT_VAGA} WHERE v.id_vaga = $1`, [id]);
  return rows[0];
}

// ---- Listagem pública (só vagas ABERTAS e dentro do prazo) ----
// filtros: curso, modelo_trabalho, uf, cidade, q, habilidades (ids separados por vírgula),
//          bolsa_min, page, limit
router.get('/', async (req, res, next) => {
  try {
    const { curso, modelo_trabalho, uf, cidade, q, habilidades, bolsa_min } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    const where = [`v.status_vaga = 'ABERTA'`, `(v.prazo_inscricao IS NULL OR v.prazo_inscricao >= CURRENT_DATE)`];
    const params = [];
    const add = (sql, val) => { params.push(val); where.push(sql.replace('?', `$${params.length}`)); };

    if (curso) add('v.curso_desejado ILIKE ?', `%${curso}%`);
    if (modelo_trabalho) add('v.modelo_trabalho = ?', String(modelo_trabalho).toUpperCase());
    if (uf) add('v.uf = ?', String(uf).toUpperCase());
    if (cidade) add('v.cidade ILIKE ?', `%${cidade}%`);
    if (q) { params.push(`%${q}%`); where.push(`(v.titulo ILIKE $${params.length} OR v.descricao ILIKE $${params.length})`); }
    if (bolsa_min !== undefined && bolsa_min !== '') {
      const bolsaNum = Number(bolsa_min);
      if (!Number.isNaN(bolsaNum)) add('v.valor_bolsa >= ?', bolsaNum);
    }
    if (habilidades) {
      const ids = String(habilidades).split(',').map(Number).filter(Number.isInteger);
      if (ids.length) add(
        'EXISTS (SELECT 1 FROM vaga_habilidade x WHERE x.id_vaga = v.id_vaga AND x.id_habilidade = ANY(?::int[]))',
        ids
      );
    }

    const W = where.join(' AND ');
    const total = (await pool.query(`SELECT COUNT(*)::int AS n FROM vaga v WHERE ${W}`, params)).rows[0].n;
    const { rows } = await pool.query(
      `${SELECT_VAGA} WHERE ${W}
       ORDER BY v.data_publicacao DESC NULLS LAST, v.id_vaga DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params
    );
    res.json({ total, page, limit, vagas: rows });
  } catch (e) { next(e); }
});

// ---- Motor de recomendação (Frente 2) ----
router.get('/recomendadas', auth('CANDIDATO'), async (req, res, next) => {
  try {
    const resultado = await recomendarVagas(pool, req.user.id, req.query);
    res.json(resultado);
  } catch (e) { next(e); }
});

// ---- Vagas da empresa logada (todos os status) ----
router.get('/minhas', auth('EMPRESA'), async (req, res, next) => {
  try {
    const params = [req.user.id];
    let extra = '';
    if (req.query.status) { params.push(String(req.query.status).toUpperCase()); extra = ' AND v.status_vaga = $2'; }
    const { rows } = await pool.query(
      `${SELECT_VAGA} WHERE v.id_empresa = $1${extra} ORDER BY v.id_vaga DESC`, params
    );
    res.json(rows);
  } catch (e) { next(e); }
});

// ---- Importação de vaga externa com IA (Frente 3) ----
router.post('/importar', auth('CANDIDATO'), async (req, res, next) => {
  let client;
  try {
    const d = importarVagaSchema.parse(req.body);

    const existente = await pool.query(
      'SELECT id_vaga FROM vaga WHERE url_origem = $1',
      [d.url_origem]
    );
    if (existente.rows[0]) {
      return res.status(409).json({
        erro: 'Esta vaga externa já foi importada (URL de origem duplicada).',
        id_vaga: existente.rows[0].id_vaga,
      });
    }

    let textoFonte = d.texto_vaga || null;
    if (!textoFonte) {
      textoFonte = await obterTextoUrl(d.url_origem);
      if (!textoFonte) {
        return res.status(422).json({
          erro: 'Não foi possível extrair o conteúdo diretamente da URL informada. Envie também o campo texto_vaga no corpo da requisição.',
        });
      }
    }

    const { rows: catalogo } = await pool.query(
      'SELECT id_habilidade, nome, categoria FROM habilidade ORDER BY id_habilidade'
    );

    const extraido = await extrairVagaExterna({
      url_origem: d.url_origem,
      plataforma_origem: d.plataforma_origem,
      texto_vaga: textoFonte,
      habilidadesCatalogo: catalogo,
    });

    client = await pool.connect();
    await client.query('BEGIN');

    // Reusa ou cria empresa com origem_cadastro = 'IMPORTADA' (D3: sem cnpj/email/senha)
    const empBusca = await client.query(
      `SELECT id_empresa
       FROM empresa
       WHERE origem_cadastro = 'IMPORTADA'
         AND LOWER(TRIM(razao_social)) = LOWER(TRIM($1))
       LIMIT 1`,
      [extraido.empresa.razao_social]
    );

    let idEmpresa;
    let empresaImportadaCriada = false;
    if (empBusca.rows[0]) {
      idEmpresa = empBusca.rows[0].id_empresa;
    } else {
      const empIns = await client.query(
        `INSERT INTO empresa (razao_social, setor, site, descricao, origem_cadastro)
         VALUES ($1, $2, $3, $4, 'IMPORTADA')
         RETURNING id_empresa`,
        [
          extraido.empresa.razao_social,
          extraido.empresa.setor,
          extraido.empresa.site,
          extraido.empresa.descricao,
        ]
      );
      idEmpresa = empIns.rows[0].id_empresa;
      empresaImportadaCriada = true;
    }

    const v = extraido.vaga;
    const vagaIns = await client.query(
      `INSERT INTO vaga (
         id_empresa, id_candidato_importador, titulo, descricao, atividades,
         curso_desejado, periodo_minimo, modelo_trabalho, cidade, uf,
         carga_horaria_semanal, valor_bolsa, qtd_vagas, data_publicacao, prazo_inscricao,
         status_vaga, origem, plataforma_origem, url_origem, data_importacao
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9, $10,
         $11, $12, $13, CURRENT_DATE, $14,
         'ABERTA', 'EXTERNA', $15, $16, CURRENT_TIMESTAMP
       ) RETURNING id_vaga`,
      [
        idEmpresa,
        req.user.id,
        v.titulo,
        v.descricao,
        v.atividades,
        v.curso_desejado,
        v.periodo_minimo,
        v.modelo_trabalho,
        v.cidade,
        v.uf,
        v.carga_horaria_semanal,
        v.valor_bolsa,
        v.qtd_vagas,
        v.prazo_inscricao,
        v.plataforma_origem,
        d.url_origem,
      ]
    );

    const idVaga = vagaIns.rows[0].id_vaga;
    if (extraido.habilidades.length) {
      await salvarHabilidades(client, idVaga, extraido.habilidades);
    }
    if (extraido.beneficios.length) {
      await salvarBeneficios(client, idVaga, extraido.beneficios);
    }

    let candidaturaCriada = null;
    if (d.adicionar_kanban) {
      const match = await calcularMatchParaCandidatoEVaga(client, req.user.id, idVaga);
      const posRes = await client.query(
        `SELECT COALESCE(MAX(posicao_kanban), -1) + 1 AS prox
         FROM candidatura
         WHERE id_candidato = $1 AND status = 'SALVA'`,
        [req.user.id]
      );
      const candIns = await client.query(
        `INSERT INTO candidatura (id_candidato, id_vaga, status, posicao_kanban, taxa_match)
         VALUES ($1, $2, 'SALVA', $3, $4)
         RETURNING id_candidatura, id_candidato, id_vaga, status, posicao_kanban, taxa_match, data_candidatura, data_atualizacao`,
        [req.user.id, idVaga, posRes.rows[0].prox, match ? match.taxa_match : null]
      );
      candidaturaCriada = candIns.rows[0];
    }

    await client.query('COMMIT');

    const vagaCompleta = await buscarVaga(idVaga);
    res.status(201).json({
      vaga: vagaCompleta,
      empresa_importada_criada: empresaImportadaCriada,
      modelo_ia: extraido.modelo_ia,
      ...(candidaturaCriada ? { candidatura: candidaturaCriada } : {}),
    });
  } catch (e) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally {
    if (client) client.release();
  }
});

// ---- Detalhe (vaga não aberta só aparece para a empresa dona) ----
router.get('/:id(\\d+)', authOpcional, async (req, res, next) => {
  try {
    const v = await buscarVaga(req.params.id);
    const dono = req.user?.tipo === 'EMPRESA' && req.user.id === v?.id_empresa;
    if (!v || (v.status_vaga !== 'ABERTA' && !dono)) {
      return res.status(404).json({ erro: 'Vaga não encontrada.' });
    }
    res.json(v);
  } catch (e) { next(e); }
});

// ---- Candidaturas recebidas por uma vaga (empresa dona) ----
router.get('/:id(\\d+)/candidaturas', auth('EMPRESA'), async (req, res, next) => {
  try {
    const { rows: vagaRows } = await pool.query(
      'SELECT id_vaga, id_empresa, titulo FROM vaga WHERE id_vaga = $1',
      [req.params.id]
    );
    const vaga = vagaRows[0];
    if (!vaga) return res.status(404).json({ erro: 'Vaga não encontrada.' });
    if (vaga.id_empresa !== req.user.id) {
      return res.status(403).json({ erro: 'Esta vaga pertence a outra empresa.' });
    }

    const params = [req.params.id];
    let filtroStatus = '';
    if (req.query.status) {
      params.push(String(req.query.status).toUpperCase());
      filtroStatus = ' AND k.status = $2';
    }

    const { rows } = await pool.query(
      `SELECT k.id_candidatura, k.id_vaga, k.status, k.posicao_kanban, k.taxa_match,
              k.data_candidatura, k.data_atualizacao,
              json_build_object(
                'id_candidato', c.id_candidato,
                'nome', c.nome,
                'email', c.email,
                'curso', c.curso,
                'instituicao', c.instituicao,
                'periodo_atual', c.periodo_atual,
                'cidade', c.cidade,
                'uf', c.uf,
                'link_perfil', c.link_perfil
              ) AS candidato,
              (SELECT COALESCE(json_agg(json_build_object(
                  'id_habilidade', h.id_habilidade,
                  'nome', h.nome,
                  'categoria', h.categoria,
                  'nivel', ch.nivel,
                  'anos_experiencia', ch.anos_experiencia
                ) ORDER BY h.nome), '[]'::json)
               FROM candidato_habilidade ch
               JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
               WHERE ch.id_candidato = c.id_candidato) AS habilidades_candidato
       FROM candidatura k
       JOIN candidato c ON c.id_candidato = k.id_candidato
       WHERE k.id_vaga = $1${filtroStatus}
       ORDER BY k.taxa_match DESC NULLS LAST, k.data_candidatura DESC`,
      params
    );

    res.json({
      id_vaga: vaga.id_vaga,
      titulo: vaga.titulo,
      total: rows.length,
      candidaturas: rows,
    });
  } catch (e) { next(e); }
});

// ---- Resumos de dúvidas da vaga (leitura + geração com IA) ----
router.get('/:id(\\d+)/resumos-duvidas', authOpcional, async (req, res, next) => {
  try {
    const v = await buscarVaga(req.params.id);
    const dono = req.user?.tipo === 'EMPRESA' && req.user.id === v?.id_empresa;
    if (!v || (v.status_vaga !== 'ABERTA' && !dono)) {
      return res.status(404).json({ erro: 'Vaga não encontrada.' });
    }

    const { rows } = await pool.query(
      `SELECT r.id_resumo, r.id_vaga, r.id_empresa_resposta,
              e.razao_social AS empresa_resposta_nome,
              r.texto_resumo, r.tema_principal, r.qtd_duvidas, r.modelo_ia,
              r.gerado_em, r.resposta_oficial, r.respondido_em
       FROM resumo_duvidas r
       LEFT JOIN empresa e ON e.id_empresa = r.id_empresa_resposta
       WHERE r.id_vaga = $1
       ORDER BY r.gerado_em DESC, r.id_resumo DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
});

router.post('/:id(\\d+)/resumos-duvidas', auth(), async (req, res, next) => {
  try {
    const d = gerarResumoSchema.parse(req.body);
    const v = await buscarVaga(req.params.id);
    const dono = req.user?.tipo === 'EMPRESA' && req.user.id === v?.id_empresa;
    if (!v || (v.status_vaga !== 'ABERTA' && !dono)) {
      return res.status(404).json({ erro: 'Vaga não encontrada.' });
    }

    const resumo = await resumirDuvidas({ vaga: v, duvidas: d.duvidas });
    const { rows } = await pool.query(
      `INSERT INTO resumo_duvidas (id_vaga, texto_resumo, tema_principal, qtd_duvidas, modelo_ia)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_resumo, id_vaga, id_empresa_resposta, texto_resumo, tema_principal,
                 qtd_duvidas, modelo_ia, gerado_em, resposta_oficial, respondido_em`,
      [v.id_vaga, resumo.texto_resumo, resumo.tema_principal, d.duvidas.length, resumo.modelo_ia]
    );
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
});

// ---- UC07: criar vaga (rascunho ou já aberta) ----
router.post('/', auth('EMPRESA'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const d = vagaSchema.parse(req.body);
    if (d.status_vaga === 'ABERTA') {
      const faltam = faltandoParaPublicar(d);
      if (faltam.length) return res.status(400).json({ erro: erroPublicar(faltam) });
      if (!prazoValidoParaAbrir(d.prazo_inscricao)) {
        return res.status(400).json({ erro: 'Para publicar, informe prazo_inscricao igual ou posterior a hoje.' });
      }
    }
    const cols = [], ph = [], vals = [];
    for (const c of CAMPOS) if (d[c] !== undefined) { vals.push(d[c]); cols.push(c); ph.push(`$${vals.length}`); }
    vals.push(req.user.id); cols.push('id_empresa'); ph.push(`$${vals.length}`);
    vals.push(d.status_vaga || 'RASCUNHO'); cols.push('status_vaga'); ph.push(`$${vals.length}`);
    if (d.status_vaga === 'ABERTA') { cols.push('data_publicacao'); ph.push('CURRENT_DATE'); }

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO vaga (${cols.join(',')}) VALUES (${ph.join(',')}) RETURNING id_vaga`, vals
    );
    if (d.habilidades?.length) await salvarHabilidades(client, rows[0].id_vaga, d.habilidades);
    if (d.beneficios?.length) await salvarBeneficios(client, rows[0].id_vaga, d.beneficios);
    await client.query('COMMIT');
    res.status(201).json(await buscarVaga(rows[0].id_vaga));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally { client.release(); }
});

// ---- Editar vaga (parcial). "habilidades" e "beneficios" substituem a lista inteira ----
router.put('/:id(\\d+)', auth('EMPRESA'), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const d = vagaSchema.omit({ status_vaga: true }).partial().parse(req.body);
    const atual = await buscarVaga(req.params.id);
    if (!atual) return res.status(404).json({ erro: 'Vaga não encontrada.' });
    if (atual.id_empresa !== req.user.id) return res.status(403).json({ erro: 'Esta vaga pertence a outra empresa.' });
    if (atual.status_vaga === 'ENCERRADA') return res.status(409).json({ erro: 'Vaga encerrada não pode ser editada.' });

    const sets = [], vals = [];
    for (const c of CAMPOS) if (d[c] !== undefined) { vals.push(d[c]); sets.push(`${c} = $${vals.length}`); }
    if (!sets.length && !d.habilidades && !d.beneficios) {
      return res.status(400).json({ erro: 'Nenhum campo para atualizar.' });
    }
    // vaga já publicada não pode perder os campos essenciais
    if (atual.status_vaga !== 'RASCUNHO') {
      const faltam = faltandoParaPublicar({ ...atual, ...d });
      if (faltam.length) return res.status(400).json({ erro: `Vaga publicada não pode ficar sem: ${faltam.join(', ')}.` });
    }

    await client.query('BEGIN');
    if (sets.length) {
      vals.push(req.params.id);
      await client.query(`UPDATE vaga SET ${sets.join(', ')} WHERE id_vaga = $${vals.length}`, vals);
    }
    if (d.habilidades) await salvarHabilidades(client, req.params.id, d.habilidades);
    if (d.beneficios) await salvarBeneficios(client, req.params.id, d.beneficios);
    await client.query('COMMIT');
    res.json(await buscarVaga(req.params.id));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    next(e);
  } finally { client.release(); }
});

// ---- Mudar status: ABERTA / PAUSADA / ENCERRADA ----
router.patch('/:id(\\d+)/status', auth('EMPRESA'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['ABERTA', 'PAUSADA', 'ENCERRADA']) }).parse(req.body);
    const v = await buscarVaga(req.params.id);
    if (!v) return res.status(404).json({ erro: 'Vaga não encontrada.' });
    if (v.id_empresa !== req.user.id) return res.status(403).json({ erro: 'Esta vaga pertence a outra empresa.' });
    if (!TRANSICOES[v.status_vaga].includes(status)) {
      return res.status(409).json({ erro: `Transição inválida: ${v.status_vaga} -> ${status}.` });
    }
    if (v.origem === 'INTERNA') {
      const faltam = faltandoParaPublicar(v);
      if (faltam.length) return res.status(400).json({ erro: erroPublicar(faltam) });
    }
    if (status === 'ABERTA' && !prazoValidoParaAbrir(v.prazo_inscricao)) {
      return res.status(400).json({ erro: 'Defina um prazo_inscricao igual ou posterior a hoje antes de abrir a vaga.' });
    }
    await pool.query(
      `UPDATE vaga SET status_vaga = $1::varchar,
         data_publicacao = CASE WHEN $1::varchar = 'ABERTA' THEN COALESCE(data_publicacao, CURRENT_DATE) ELSE data_publicacao END
       WHERE id_vaga = $2`,
      [status, req.params.id]
    );
    res.json(await buscarVaga(req.params.id));
  } catch (e) { next(e); }
});

module.exports = router;
