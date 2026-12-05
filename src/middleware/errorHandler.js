const { ZodError } = require('zod');

const UNIQUE_MESSAGES = {
  empresa_email_key: 'Já existe uma empresa cadastrada com este e-mail.',
  empresa_cnpj_key: 'Já existe uma empresa cadastrada com este CNPJ.',
  candidato_email_key: 'Já existe um candidato cadastrado com este e-mail.',
  habilidade_nome_key: 'Já existe uma habilidade com este nome.',
  vaga_url_origem_key: 'Esta vaga externa já foi importada (URL de origem duplicada).',
  uq_candidatura: 'Você já possui uma candidatura registrada para esta vaga (RN2).',
  candidato_habilidade_pkey: 'Esta habilidade já está cadastrada no perfil do candidato.',
  vaga_habilidade_pkey: 'Esta habilidade já está vinculada à vaga.',
  vaga_beneficio_pkey: 'Este benefício já está vinculado à vaga.',
};

const CHECK_MESSAGES = {
  ck_empresa_origem: "Origem de cadastro da empresa inválida (use 'PROPRIA' ou 'IMPORTADA').",
  ck_empresa_cadastro_proprio: 'Empresa própria deve informar CNPJ, e-mail e senha.',
  ck_candidato_periodo: 'O período atual do candidato deve ser maior que zero.',
  ck_candidato_lgpd: 'É obrigatório aceitar os termos da LGPD para concluir o cadastro.',
  ck_habilidade_categoria: "Categoria de habilidade inválida (use 'TECNICA', 'COMPORTAMENTAL' ou 'IDIOMA').",
  ck_vaga_periodo: 'O período mínimo da vaga deve ser maior que zero.',
  ck_vaga_modelo: "Modelo de trabalho inválido (use 'PRESENCIAL', 'HIBRIDO' ou 'REMOTO').",
  ck_vaga_carga: 'A carga horária semanal deve estar entre 1 e 40 horas.',
  ck_vaga_bolsa: 'O valor da bolsa não pode ser negativo.',
  ck_vaga_qtd: 'A quantidade de vagas deve ser no mínimo 1.',
  ck_vaga_prazo: 'O prazo de inscrição deve ser igual ou posterior à data de publicação.',
  ck_vaga_status: "Status da vaga inválido (use 'RASCUNHO', 'ABERTA', 'PAUSADA' ou 'ENCERRADA').",
  ck_vaga_origem: "Origem da vaga inválida (use 'INTERNA' ou 'EXTERNA').",
  ck_vaga_externa: 'Vaga externa exige plataforma_origem, url_origem e data_importacao; vaga interna não pode ter esses campos.',
  ck_vaga_interna_publicada: 'Vaga interna fora de rascunho exige modelo_trabalho, curso_desejado e prazo_inscricao.',
  ck_vh_nivel: 'O nível mínimo da habilidade da vaga deve estar entre 1 e 5.',
  ck_vh_peso: 'O peso_match da habilidade deve ser um inteiro entre 1 e 10.',
  ck_ch_nivel: 'O nível da habilidade do candidato deve estar entre 1 e 5.',
  ck_ch_anos: 'Os anos de experiência não podem ser negativos.',
  ck_candidatura_status: "Status de candidatura inválido (use 'SALVA', 'APLICADA', 'TESTES', 'ENTREVISTA' ou 'FINALIZADA').",
  ck_candidatura_posicao: 'A posição no Kanban deve ser maior ou igual a zero.',
  ck_candidatura_taxa: 'A taxa_match deve estar entre 0 e 100.',
  ck_resumo_qtd: 'A quantidade de dúvidas resumidas deve ser no mínimo 1.',
  ck_resumo_resposta: 'A resposta oficial deve preencher resposta_oficial, respondido_em e id_empresa_resposta em conjunto.',
};

function classificarRegraDeNegocio(err) {
  const msg = String(err.message || '');
  if (/dona da vaga/i.test(msg)) {
    return { status: 403, erro: msg };
  }
  if (/Transi[cç][aã]o de status inv[aá]lida/i.test(msg)) {
    return { status: 409, erro: msg };
  }
  return null;
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      erro: 'Dados inválidos.',
      detalhes: err.errors.map((e) => ({ campo: e.path.join('.'), mensagem: e.message })),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }

  if (err?.status && Number.isInteger(err.status)) {
    return res.status(err.status).json({
      erro: err.message,
      ...(err.detalhes ? { detalhes: err.detalhes } : {}),
    });
  }

  if (err?.code === '23505') {
    const mensagem =
      UNIQUE_MESSAGES[err.constraint] ||
      'Registro já existe (violação de unicidade em e-mail, CNPJ, URL ou chave única).';
    return res.status(409).json({
      erro: mensagem,
      ...(err.constraint ? { detalhe: err.constraint } : {}),
    });
  }

  if (err?.code === '23514') {
    const regra = classificarRegraDeNegocio(err);
    if (regra) {
      return res.status(regra.status).json({ erro: regra.erro });
    }
    const mensagem =
      CHECK_MESSAGES[err.constraint] ||
      err.message ||
      'Os dados enviados violam uma regra de validação do banco.';
    return res.status(400).json({
      erro: mensagem,
      ...(err.constraint ? { detalhe: err.constraint } : {}),
    });
  }

  if (err?.code === 'P0001') {
    const regra = classificarRegraDeNegocio(err);
    if (regra) {
      return res.status(regra.status).json({ erro: regra.erro });
    }
    return res.status(400).json({
      erro: err.message || 'Operação bloqueada por regra de negócio no banco de dados.',
    });
  }

  if (err?.code === '23503') {
    const emUso = /is still referenced/i.test(String(err.detail || err.message || ''));
    if (emUso) {
      return res.status(409).json({
        erro: 'Não é possível excluir o registro porque ele está vinculado a outros dados.',
        ...(err.constraint ? { detalhe: err.constraint } : {}),
      });
    }
    return res.status(400).json({
      erro: 'Referência inválida (registro relacionado não encontrado, como vaga, empresa ou habilidade inexistente).',
      ...(err.constraint ? { detalhe: err.constraint } : {}),
    });
  }

  if (err?.code === '23502') {
    return res.status(400).json({
      erro: `Campo obrigatório não informado${err.column ? `: ${err.column}` : ''}.`,
    });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({ erro: 'Formato de dado inválido para um dos campos enviados.' });
  }

  console.error(err);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
}

module.exports = errorHandler;
