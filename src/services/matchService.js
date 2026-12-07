function normalizarTexto(valor) {
  if (!valor) return '';
  return String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'e', 'para', 'com', 'na', 'no']);

function tokenizar(valor) {
  return normalizarTexto(valor)
    .split(' ')
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function pontuarCurso(cursoCandidato, cursoVaga) {
  if (!cursoVaga) return { pontos: 10, compativel: true };
  const cand = normalizarTexto(cursoCandidato);
  const vaga = normalizarTexto(cursoVaga);
  if (!cand) return { pontos: 0, compativel: false };

  if (cand === vaga || cand.includes(vaga) || vaga.includes(cand)) {
    return { pontos: 15, compativel: true };
  }

  const tokensCand = new Set(tokenizar(cand));
  const tokensVaga = tokenizar(vaga);
  if (!tokensVaga.length) return { pontos: 10, compativel: true };

  const comuns = tokensVaga.filter((t) => tokensCand.has(t)).length;
  if (comuns === 0) return { pontos: 0, compativel: false };

  const razao = comuns / tokensVaga.length;
  return {
    pontos: Number((10 * razao).toFixed(2)),
    compativel: razao >= 0.5,
  };
}

function pontuarPeriodo(periodoAtual, periodoMinimo) {
  if (periodoMinimo === null || periodoMinimo === undefined) {
    return { pontos: 5, compativel: true };
  }
  if (periodoAtual === null || periodoAtual === undefined) {
    return { pontos: 2.5, compativel: null };
  }
  if (Number(periodoAtual) >= Number(periodoMinimo)) {
    return { pontos: 5, compativel: true };
  }
  if (Number(periodoAtual) === Number(periodoMinimo) - 1) {
    return { pontos: 2.5, compativel: false };
  }
  return { pontos: 0, compativel: false };
}

function pontuarLocalizacao(candidato, vaga) {
  if (vaga.modelo_trabalho === 'REMOTO') {
    return { pontos: 5, compativel: true };
  }
  const candUf = normalizarTexto(candidato.uf);
  const vagaUf = normalizarTexto(vaga.uf);
  const candCidade = normalizarTexto(candidato.cidade);
  const vagaCidade = normalizarTexto(vaga.cidade);

  if (!vagaUf && !vagaCidade) {
    return { pontos: 2.5, compativel: true };
  }
  if (candCidade && vagaCidade && candCidade === vagaCidade && (!candUf || !vagaUf || candUf === vagaUf)) {
    return { pontos: 5, compativel: true };
  }
  if (candUf && vagaUf && candUf === vagaUf) {
    return { pontos: 3, compativel: true };
  }
  if (!candUf && !candCidade) {
    return { pontos: 2.5, compativel: null };
  }
  return { pontos: 0, compativel: false };
}

/**
 * Calcula a taxa_match (0..100) entre um candidato e uma vaga.
 */
function calcularMatch(candidato, candidatoHabilidades, vaga, vagaHabilidades) {
  const mapaCand = new Map(
    (candidatoHabilidades || []).map((h) => [Number(h.id_habilidade), h])
  );

  const habilidadesVaga = vagaHabilidades || [];
  const atendidas = [];
  const parciais = [];
  const faltantes = [];

  let somaPesos = 0;
  let somaCreditos = 0;
  let totalObrigatorias = 0;
  let obrigatoriasAusentes = 0;

  for (const vh of habilidadesVaga) {
    const peso = Math.max(1, Math.min(10, Number(vh.peso_match) || 1));
    const nivelMin = Math.max(1, Math.min(5, Number(vh.nivel_minimo) || 1));
    const ch = mapaCand.get(Number(vh.id_habilidade));

    somaPesos += peso;
    if (vh.obrigatoria) totalObrigatorias += 1;

    if (!ch) {
      if (vh.obrigatoria) obrigatoriasAusentes += 1;
      faltantes.push({
        id_habilidade: vh.id_habilidade,
        nome: vh.nome,
        nivel_minimo: nivelMin,
        obrigatoria: Boolean(vh.obrigatoria),
        peso_match: peso,
      });
      continue;
    }

    const nivelCand = Number(ch.nivel);
    if (nivelCand >= nivelMin) {
      somaCreditos += peso;
      atendidas.push({
        id_habilidade: vh.id_habilidade,
        nome: vh.nome,
        nivel_candidato: nivelCand,
        nivel_minimo: nivelMin,
        peso_match: peso,
      });
    } else {
      const fracao = nivelCand / nivelMin;
      somaCreditos += peso * fracao;
      parciais.push({
        id_habilidade: vh.id_habilidade,
        nome: vh.nome,
        nivel_candidato: nivelCand,
        nivel_minimo: nivelMin,
        peso_match: peso,
      });
    }
  }

  const cursoInfo = pontuarCurso(candidato.curso, vaga.curso_desejado);
  const periodoInfo = pontuarPeriodo(candidato.periodo_atual, vaga.periodo_minimo);
  const locInfo = pontuarLocalizacao(candidato, vaga);
  const perfilPontos = cursoInfo.pontos + periodoInfo.pontos + locInfo.pontos; // máx 25

  let score;
  if (somaPesos > 0) {
    let scoreHabilidades = (somaCreditos / somaPesos) * 100;
    if (totalObrigatorias > 0 && obrigatoriasAusentes > 0) {
      scoreHabilidades *= 1 - 0.25 * (obrigatoriasAusentes / totalObrigatorias);
    }
    score = 0.75 * scoreHabilidades + perfilPontos;
  } else {
    score = (perfilPontos / 25) * 100;
  }

  const taxa_match = Number(Math.max(0, Math.min(100, score)).toFixed(2));

  return {
    taxa_match,
    detalhes_match: {
      habilidades_atendidas: atendidas,
      habilidades_parciais: parciais,
      habilidades_faltantes: faltantes,
      curso_compativel: cursoInfo.compativel,
      periodo_compativel: periodoInfo.compativel,
      localizacao_compativel: locInfo.compativel,
    },
  };
}

async function buscarPerfilParaMatch(db, idCandidato) {
  const candRes = await db.query(
    `SELECT id_candidato, nome, email, curso, instituicao, periodo_atual, cidade, uf, link_perfil
     FROM candidato
     WHERE id_candidato = $1`,
    [idCandidato]
  );
  const candidato = candRes.rows[0];
  if (!candidato) return null;

  const habRes = await db.query(
    `SELECT ch.id_habilidade, ch.nivel, ch.anos_experiencia, h.nome, h.categoria
     FROM candidato_habilidade ch
     JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
     WHERE ch.id_candidato = $1`,
    [idCandidato]
  );

  return { candidato, habilidades: habRes.rows };
}

async function calcularMatchParaCandidatoEVaga(db, idCandidato, idVaga) {
  const perfil = await buscarPerfilParaMatch(db, idCandidato);
  if (!perfil) return null;

  const vagaRes = await db.query(
    `SELECT v.*,
       (SELECT COALESCE(json_agg(json_build_object(
           'id_habilidade', h.id_habilidade, 'nome', h.nome, 'categoria', h.categoria,
           'nivel_minimo', vh.nivel_minimo, 'obrigatoria', vh.obrigatoria, 'peso_match', vh.peso_match
         ) ORDER BY h.nome), '[]'::json)
        FROM vaga_habilidade vh
        JOIN habilidade h ON h.id_habilidade = vh.id_habilidade
        WHERE vh.id_vaga = v.id_vaga) AS habilidades
     FROM vaga v
     WHERE v.id_vaga = $1`,
    [idVaga]
  );

  const vaga = vagaRes.rows[0];
  if (!vaga) return null;

  return calcularMatch(perfil.candidato, perfil.habilidades, vaga, vaga.habilidades);
}

async function recomendarVagas(db, idCandidato, filtros = {}) {
  const perfil = await buscarPerfilParaMatch(db, idCandidato);
  if (!perfil) {
    const erro = new Error('Candidato não encontrado.');
    erro.status = 404;
    throw erro;
  }

  const {
    modelo_trabalho,
    uf,
    cidade,
    curso,
    bolsa_min,
    min_match,
    ocultar_candidatadas,
  } = filtros;

  const page = Math.max(parseInt(filtros.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(filtros.limit, 10) || 20, 1), 50);

  const where = [
    `v.status_vaga = 'ABERTA'`,
    `(v.prazo_inscricao IS NULL OR v.prazo_inscricao >= CURRENT_DATE)`,
  ];
  const params = [idCandidato];

  const add = (sql, val) => {
    params.push(val);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (modelo_trabalho) add('v.modelo_trabalho = ?', String(modelo_trabalho).toUpperCase());
  if (uf) add('v.uf = ?', String(uf).toUpperCase());
  if (cidade) add('v.cidade ILIKE ?', `%${cidade}%`);
  if (curso) add('v.curso_desejado ILIKE ?', `%${curso}%`);
  if (bolsa_min !== undefined && bolsa_min !== '') {
    const bolsaNum = Number(bolsa_min);
    if (!Number.isNaN(bolsaNum)) add('v.valor_bolsa >= ?', bolsaNum);
  }
  if (String(ocultar_candidatadas).toLowerCase() === 'true') {
    where.push('k.id_candidatura IS NULL');
  }

  const sql = `
    SELECT v.*, e.razao_social AS empresa_nome,
      k.id_candidatura,
      k.status AS status_candidatura,
      (SELECT COALESCE(json_agg(b.beneficio ORDER BY b.beneficio), '[]'::json)
         FROM vaga_beneficio b WHERE b.id_vaga = v.id_vaga) AS beneficios,
      (SELECT COALESCE(json_agg(json_build_object(
          'id_habilidade', h.id_habilidade, 'nome', h.nome, 'categoria', h.categoria,
          'nivel_minimo', vh.nivel_minimo, 'obrigatoria', vh.obrigatoria, 'peso_match', vh.peso_match
        ) ORDER BY h.nome), '[]'::json)
       FROM vaga_habilidade vh JOIN habilidade h USING (id_habilidade)
       WHERE vh.id_vaga = v.id_vaga) AS habilidades
    FROM vaga v
    JOIN empresa e USING (id_empresa)
    LEFT JOIN candidatura k ON k.id_vaga = v.id_vaga AND k.id_candidato = $1
    WHERE ${where.join(' AND ')}`;

  const { rows } = await db.query(sql, params);

  const minMatchNum =
    min_match !== undefined && min_match !== '' && !Number.isNaN(Number(min_match))
      ? Number(min_match)
      : null;

  const avaliadas = rows
    .map((v) => {
      const { taxa_match, detalhes_match } = calcularMatch(
        perfil.candidato,
        perfil.habilidades,
        v,
        v.habilidades
      );
      return {
        ...v,
        ja_candidatado: Boolean(v.id_candidatura),
        taxa_match,
        detalhes_match,
      };
    })
    .filter((v) => (minMatchNum === null ? true : v.taxa_match >= minMatchNum))
    .sort((a, b) => {
      if (b.taxa_match !== a.taxa_match) return b.taxa_match - a.taxa_match;
      const da = a.data_publicacao || '';
      const dbData = b.data_publicacao || '';
      if (dbData !== da) return dbData.localeCompare(da);
      return b.id_vaga - a.id_vaga;
    });

  const total = avaliadas.length;
  const inicio = (page - 1) * limit;

  return {
    total,
    page,
    limit,
    candidato_habilidades_qtd: perfil.habilidades.length,
    vagas: avaliadas.slice(inicio, inicio + limit),
  };
}

module.exports = {
  calcularMatch,
  calcularMatchParaCandidatoEVaga,
  recomendarVagas,
};
