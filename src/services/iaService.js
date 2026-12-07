const { GoogleGenAI } = require('@google/genai');

const MODELO_PADRAO = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').slice(0, 60);
const MODELOS_FALLBACK = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'];
const MODELOS_VALIDOS = new Set(['PRESENCIAL', 'HIBRIDO', 'REMOTO']);

function criarClienteGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    const err = new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({ apiKey: String(apiKey).trim() });
}

function extrairJsonResposta(texto) {
  if (!texto) {
    const err = new Error('A IA retornou uma resposta vazia.');
    err.status = 502;
    throw err;
  }
  const limpo = String(texto)
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(limpo);
  } catch {
    const inicio = limpo.indexOf('{');
    const fim = limpo.lastIndexOf('}');
    if (inicio !== -1 && fim > inicio) {
      try {
        return JSON.parse(limpo.slice(inicio, fim + 1));
      } catch { /* cai no erro abaixo */ }
    }
    const err = new Error('Não foi possível interpretar o JSON retornado pela IA.');
    err.status = 502;
    throw err;
  }
}

function formatarErroGemini(e) {
  const bruto = String(e?.message || 'Erro desconhecido no Gemini');
  try {
    const parsed = JSON.parse(bruto);
    if (parsed?.error?.message) return parsed.error.message;
  } catch { /* usa bruto */ }
  return bruto;
}

function ehModeloIndisponivel(e) {
  const msg = String(e?.message || '');
  return e?.status === 404 || /NOT_FOUND|no longer available|not found/i.test(msg);
}

async function chamarGeminiJson(prompt) {
  const ai = criarClienteGemini();
  const candidatosModelo = process.env.GEMINI_MODEL
    ? [MODELO_PADRAO]
    : Array.from(new Set([MODELO_PADRAO, ...MODELOS_FALLBACK]));

  let ultimoErro;
  for (const modelo of candidatosModelo) {
    try {
      const response = await ai.models.generateContent({
        model: modelo,
        contents: prompt,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });
      return { dados: extrairJsonResposta(response.text), modeloUtilizado: modelo.slice(0, 60) };
    } catch (e) {
      if (e.status && e.status >= 500 && e.status !== 502) throw e;
      ultimoErro = e;
      if (!ehModeloIndisponivel(e)) break;
    }
  }

  if (ultimoErro?.status === 502) throw ultimoErro;
  const err = new Error(`Falha ao consultar o serviço de IA (Gemini): ${formatarErroGemini(ultimoErro)}`);
  err.status = 502;
  throw err;
}

async function obterTextoUrl(url) {
  try {
    const resp = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MatchEstagioBot/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const texto = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim();
    return texto.length >= 40 ? texto.slice(0, 15000) : null;
  } catch {
    return null;
  }
}

function cortar(valor, max) {
  if (valor === null || valor === undefined) return null;
  const s = String(valor).trim();
  return s ? s.slice(0, max) : null;
}

function inteiroOuNull(valor, min, max) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Math.round(Number(valor));
  if (!Number.isFinite(n)) return null;
  if (min !== undefined && n < min) return null;
  if (max !== undefined && n > max) return max;
  return n;
}

function detectarPlataforma(url, informado) {
  if (informado && String(informado).trim()) {
    return cortar(informado, 50);
  }
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('linkedin')) return 'LinkedIn';
    if (host.includes('gupy')) return 'Gupy';
    if (host.includes('indeed')) return 'Indeed';
    if (host.includes('glassdoor')) return 'Glassdoor';
    if (host.includes('ciee')) return 'CIEE';
    if (host.includes('infojobs')) return 'InfoJobs';
    if (host.includes('catho')) return 'Catho';
    if (host.includes('vagas.com')) return 'Vagas.com';
    return cortar(host.replace(/^www\./, ''), 50) || 'Web';
  } catch {
    return 'Web';
  }
}

async function extrairVagaExterna({ url_origem, plataforma_origem, texto_vaga, habilidadesCatalogo }) {
  const catalogoStr = habilidadesCatalogo
    .map((h) => `${h.id_habilidade}:${h.nome}(${h.categoria})`)
    .join(', ');

  const hoje = new Date().toLocaleDateString('en-CA');
  const prompt = `Você é um extrator estruturado de vagas de estágio em português do Brasil.
Analise a descrição da vaga abaixo e devolva EXCLUSIVAMENTE um objeto JSON válido seguindo exatamente este schema:
{
  "empresa": {
    "razao_social": "string (obrigatório, máx 200 caracteres; se não constar, use 'Empresa não informada')",
    "setor": "string ou null (máx 100)",
    "site": "string ou null (máx 255)",
    "descricao": "string ou null"
  },
  "vaga": {
    "titulo": "string (obrigatório, máx 200)",
    "descricao": "string ou null",
    "atividades": "string ou null",
    "curso_desejado": "string ou null (máx 100)",
    "periodo_minimo": "inteiro > 0 ou null",
    "modelo_trabalho": "'PRESENCIAL' | 'HIBRIDO' | 'REMOTO' | null",
    "cidade": "string ou null (máx 100)",
    "uf": "sigla UF de 2 letras maiúsculas ou null",
    "carga_horaria_semanal": "inteiro entre 1 e 40 ou null",
    "valor_bolsa": "número >= 0 ou null",
    "qtd_vagas": "inteiro >= 1 (padrão 1)",
    "prazo_inscricao": "data AAAA-MM-DD >= ${hoje} ou null"
  },
  "beneficios": ["lista de strings curtas, máx 100 caracteres cada"],
  "habilidades": [
    { "id_habilidade": 1, "nivel_minimo": 1..5, "obrigatoria": true|false, "peso_match": 1..10 }
  ]
}

Use APENAS os IDs de habilidade do catálogo oficial abaixo (não invente IDs):
[${catalogoStr}]

URL de origem: ${url_origem}
Texto da vaga:
"""
${String(texto_vaga).slice(0, 15000)}
"""`;

  const { dados: bruto, modeloUtilizado } = await chamarGeminiJson(prompt);
  const empBruta = bruto.empresa || {};
  const vagaBruta = bruto.vaga || {};

  const idsValidos = new Set(habilidadesCatalogo.map((h) => Number(h.id_habilidade)));
  const ufBruta = cortar(vagaBruta.uf, 2);
  const ufLimpa = ufBruta && /^[A-Za-z]{2}$/.test(ufBruta) ? ufBruta.toUpperCase() : null;

  const modeloLimpo = vagaBruta.modelo_trabalho
    ? String(vagaBruta.modelo_trabalho).trim().toUpperCase()
    : null;

  let prazoLimpo = null;
  if (vagaBruta.prazo_inscricao && /^\d{4}-\d{2}-\d{2}$/.test(String(vagaBruta.prazo_inscricao).trim())) {
    const p = String(vagaBruta.prazo_inscricao).trim();
    if (p >= hoje) prazoLimpo = p;
  }

  let bolsaLimpa = null;
  if (vagaBruta.valor_bolsa !== null && vagaBruta.valor_bolsa !== undefined && vagaBruta.valor_bolsa !== '') {
    const num = Number(vagaBruta.valor_bolsa);
    if (Number.isFinite(num) && num >= 0) {
      bolsaLimpa = Number(num.toFixed(2));
    }
  }

  const beneficios = [];
  const benefVistos = new Set();
  for (const item of Array.isArray(bruto.beneficios) ? bruto.beneficios : []) {
    const b = cortar(item, 100);
    if (!b) continue;
    const chave = b.toLowerCase();
    if (!benefVistos.has(chave)) {
      benefVistos.add(chave);
      beneficios.push(b);
    }
  }

  const habilidades = [];
  const habVistas = new Set();
  for (const h of Array.isArray(bruto.habilidades) ? bruto.habilidades : []) {
    const id = Number(h?.id_habilidade);
    if (!Number.isInteger(id) || !idsValidos.has(id) || habVistas.has(id)) continue;
    habVistas.add(id);
    habilidades.push({
      id_habilidade: id,
      nivel_minimo: inteiroOuNull(h.nivel_minimo, 1, 5) || 2,
      obrigatoria: Boolean(h.obrigatoria),
      peso_match: inteiroOuNull(h.peso_match, 1, 10) || 5,
    });
  }

  return {
    modelo_ia: modeloUtilizado,
    empresa: {
      razao_social: cortar(empBruta.razao_social, 200) || 'Empresa não informada',
      setor: cortar(empBruta.setor, 100),
      site: cortar(empBruta.site, 255),
      descricao: empBruta.descricao ? String(empBruta.descricao).trim() : null,
    },
    vaga: {
      titulo: cortar(vagaBruta.titulo, 200) || 'Vaga de Estágio Importada',
      descricao: vagaBruta.descricao ? String(vagaBruta.descricao).trim() : String(texto_vaga).slice(0, 2000),
      atividades: vagaBruta.atividades ? String(vagaBruta.atividades).trim() : null,
      curso_desejado: cortar(vagaBruta.curso_desejado, 100),
      periodo_minimo: inteiroOuNull(vagaBruta.periodo_minimo, 1, 20),
      modelo_trabalho: MODELOS_VALIDOS.has(modeloLimpo) ? modeloLimpo : null,
      cidade: cortar(vagaBruta.cidade, 100),
      uf: ufLimpa,
      carga_horaria_semanal: inteiroOuNull(vagaBruta.carga_horaria_semanal, 1, 40),
      valor_bolsa: bolsaLimpa,
      qtd_vagas: inteiroOuNull(vagaBruta.qtd_vagas, 1, 1000) || 1,
      prazo_inscricao: prazoLimpo,
      plataforma_origem: detectarPlataforma(url_origem, plataforma_origem),
    },
    beneficios,
    habilidades,
  };
}

async function resumirDuvidas({ vaga, duvidas }) {
  const listaNumerada = duvidas.map((d, i) => `${i + 1}. ${d}`).join('\n');
  const prompt = `Você é um assistente que ajuda empresas a responderem dúvidas recorrentes de candidatos sobre vagas de estágio.
Leia os dados da vaga e a lista de dúvidas dos candidatos e devolva EXCLUSIVAMENTE um JSON válido com:
{
  "tema_principal": "string concisa resumindo o tema central (máximo 150 caracteres)",
  "texto_resumo": "síntese clara e objetiva em português agrupando as principais perguntas para que a empresa dê uma única resposta oficial"
}

Vaga: ${vaga.titulo} (${vaga.empresa_nome || 'Empresa'})
Modelo de trabalho: ${vaga.modelo_trabalho || 'Não informado'}
Curso desejado: ${vaga.curso_desejado || 'Não informado'}

Dúvidas enviadas (${duvidas.length}):
${listaNumerada}`;

  const { dados: bruto, modeloUtilizado } = await chamarGeminiJson(prompt);
  const tema_principal = cortar(bruto.tema_principal, 150) || 'Dúvidas gerais sobre a vaga';
  const texto_resumo = bruto.texto_resumo ? String(bruto.texto_resumo).trim() : '';

  if (!texto_resumo) {
    const err = new Error('A IA não retornou o texto do resumo de dúvidas.');
    err.status = 502;
    throw err;
  }

  return {
    tema_principal,
    texto_resumo,
    modelo_ia: modeloUtilizado,
  };
}

module.exports = {
  MODELO_PADRAO,
  obterTextoUrl,
  extrairVagaExterna,
  resumirDuvidas,
};
