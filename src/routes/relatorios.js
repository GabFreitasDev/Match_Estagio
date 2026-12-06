const router = require('express').Router();
const pool = require('../db');

const CONSULTAS = [
  {
    numero: 1,
    titulo: 'Quantidade de vagas por situação',
    descricao:
      'Contar quantas vagas existem em cada situação (RASCUNHO, ABERTA, PAUSADA e ENCERRADA), para dar um panorama geral do catálogo de vagas da plataforma.',
    tabelas: ['VAGA'],
    recursos_sql: ['COUNT', 'GROUP BY'],
    sql: `SELECT status_vaga, COUNT(*) AS total_vagas
FROM vaga
GROUP BY status_vaga
ORDER BY total_vagas DESC;`,
  },
  {
    numero: 2,
    titulo: 'Bolsa média e total ofertado por modelo de trabalho',
    descricao:
      'Considerando apenas as vagas abertas que informam o valor da bolsa (valor_bolsa não nulo), calcular, para cada modelo de trabalho (PRESENCIAL, HIBRIDO e REMOTO), a quantidade de vagas, o valor médio da bolsa e a soma dos valores de bolsa.',
    tabelas: ['VAGA'],
    recursos_sql: ['COUNT', 'AVG', 'SUM', 'GROUP BY', 'IS NOT NULL'],
    sql: `SELECT modelo_trabalho,
       COUNT(*)                   AS qtd_vagas,
       ROUND(AVG(valor_bolsa), 2) AS media_bolsa,
       SUM(valor_bolsa)           AS soma_bolsas
FROM vaga
WHERE status_vaga = 'ABERTA'
  AND valor_bolsa IS NOT NULL
GROUP BY modelo_trabalho
ORDER BY media_bolsa DESC;`,
  },
  {
    numero: 3,
    titulo: 'Empresas com várias vagas abertas',
    descricao:
      'Listar a razão social das empresas que possuem pelo menos 2 vagas abertas, junto com o número dessas vagas.',
    tabelas: ['EMPRESA', 'VAGA'],
    recursos_sql: ['INNER JOIN', 'COUNT', 'GROUP BY', 'HAVING'],
    sql: `SELECT e.razao_social, COUNT(*) AS vagas_abertas
FROM empresa e
INNER JOIN vaga v ON v.id_empresa = e.id_empresa
WHERE v.status_vaga = 'ABERTA'
GROUP BY e.id_empresa, e.razao_social
HAVING COUNT(*) >= 2
ORDER BY vagas_abertas DESC;`,
  },
  {
    numero: 4,
    titulo: 'Vagas com prazo de inscrição terminando em breve',
    descricao:
      'Listar as vagas abertas cujo prazo de inscrição termina entre a data de hoje e 15 dias à frente, mostrando também quantos dias faltam para o encerramento das inscrições.',
    tabelas: ['VAGA', 'EMPRESA'],
    recursos_sql: ['INNER JOIN', 'BETWEEN', 'Uso de datas'],
    sql: `SELECT v.titulo,
       e.razao_social,
       v.prazo_inscricao,
       v.prazo_inscricao - CURRENT_DATE AS dias_restantes
FROM vaga v
INNER JOIN empresa e ON e.id_empresa = v.id_empresa
WHERE v.status_vaga = 'ABERTA'
  AND v.prazo_inscricao BETWEEN CURRENT_DATE AND CURRENT_DATE + 15
ORDER BY v.prazo_inscricao;`,
  },
  {
    numero: 5,
    titulo: 'Vagas de desenvolvimento ou de cursos iniciados por "Ci", com bolsa em uma faixa',
    descricao:
      'Listar as vagas abertas cujo título contenha a palavra "Desenvolvedor" ou cujo curso desejado comece com "Ci" (como "Ciência da Computação") e cujo valor da bolsa esteja entre R$ 1.000,00 e R$ 2.000,00.',
    tabelas: ['VAGA'],
    recursos_sql: ['LIKE', 'BETWEEN', 'AND', 'OR'],
    sql: `SELECT titulo, curso_desejado, valor_bolsa
FROM vaga
WHERE status_vaga = 'ABERTA'
  AND (titulo LIKE '%Desenvolvedor%' OR curso_desejado LIKE 'Ci%')
  AND valor_bolsa BETWEEN 1000 AND 2000
ORDER BY valor_bolsa DESC;`,
  },
  {
    numero: 6,
    titulo: 'Candidatos que ainda não se candidataram',
    descricao:
      'Listar o nome e o curso dos candidatos que não possuem nenhuma candidatura registrada, para que a plataforma possa incentivá-los a se candidatar.',
    tabelas: ['CANDIDATO', 'CANDIDATURA'],
    recursos_sql: ['LEFT JOIN', 'IS NULL'],
    sql: `SELECT c.nome, c.curso
FROM candidato c
LEFT JOIN candidatura k ON k.id_candidato = c.id_candidato
WHERE k.id_candidatura IS NULL
ORDER BY c.nome;`,
  },
  {
    numero: 7,
    titulo: 'Vagas que exigem alguma habilidade obrigatória',
    descricao:
      'Listar as vagas abertas que exigem pelo menos uma habilidade marcada como obrigatória, sem repetir a vaga quando ela tiver várias habilidades obrigatórias.',
    tabelas: ['VAGA', 'VAGA_HABILIDADE'],
    recursos_sql: ['EXISTS'],
    sql: `SELECT v.titulo
FROM vaga v
WHERE v.status_vaga = 'ABERTA'
  AND EXISTS (SELECT 1
              FROM vaga_habilidade vh
              WHERE vh.id_vaga = v.id_vaga
                AND vh.obrigatoria = TRUE)
ORDER BY v.titulo;`,
  },
  {
    numero: 8,
    titulo: 'Candidaturas em andamento no último mês',
    descricao:
      'Listar as candidaturas que estão nas etapas TESTES ou ENTREVISTA e que foram feitas nos últimos 30 dias, mostrando o nome do candidato, o título da vaga, a etapa, a taxa de match e a data da candidatura.',
    tabelas: ['CANDIDATURA', 'CANDIDATO', 'VAGA'],
    recursos_sql: ['INNER JOIN', 'IN', 'Uso de datas'],
    sql: `SELECT c.nome   AS candidato,
       v.titulo AS vaga,
       k.status,
       k.taxa_match,
       k.data_candidatura
FROM candidatura k
INNER JOIN candidato c ON c.id_candidato = k.id_candidato
INNER JOIN vaga v      ON v.id_vaga      = k.id_vaga
WHERE k.status IN ('TESTES', 'ENTREVISTA')
  AND k.data_candidatura >= CURRENT_DATE - 30
ORDER BY k.taxa_match DESC;`,
  },
  {
    numero: 9,
    titulo: 'Candidatos com habilidades de idioma',
    descricao:
      'Listar o nome e o e-mail dos candidatos que possuem pelo menos uma habilidade da categoria IDIOMA.',
    tabelas: ['CANDIDATO', 'CANDIDATO_HABILIDADE', 'HABILIDADE'],
    recursos_sql: ['IN com subconsulta', 'INNER JOIN'],
    sql: `SELECT c.nome, c.email
FROM candidato c
WHERE c.id_candidato IN (
    SELECT ch.id_candidato
    FROM candidato_habilidade ch
    INNER JOIN habilidade h ON h.id_habilidade = ch.id_habilidade
    WHERE h.categoria = 'IDIOMA'
)
ORDER BY c.nome;`,
  },
  {
    numero: 10,
    titulo: 'Lista de contatos da plataforma',
    descricao:
      'Gerar uma única lista com o nome e o e-mail de todas as empresas e de todos os candidatos, indicando o tipo de cada contato (EMPRESA ou CANDIDATO). Empresas importadas não têm e-mail e devem ficar fora da lista.',
    tabelas: ['EMPRESA', 'CANDIDATO'],
    recursos_sql: ['UNION', 'IS NOT NULL'],
    sql: `SELECT razao_social AS nome, email, 'EMPRESA' AS tipo
FROM empresa
WHERE email IS NOT NULL
UNION
SELECT nome, email, 'CANDIDATO' AS tipo
FROM candidato
ORDER BY tipo, nome;`,
  },
  {
    numero: 11,
    titulo: 'Habilidades exigidas por vagas e possuídas por candidatos',
    descricao:
      'Listar o nome e a categoria das habilidades que aparecem, ao mesmo tempo, nas exigências de alguma vaga e no perfil de algum candidato.',
    tabelas: ['VAGA_HABILIDADE', 'CANDIDATO_HABILIDADE', 'HABILIDADE'],
    recursos_sql: ['INTERSECT', 'IN com subconsulta'],
    sql: `SELECT h.nome, h.categoria
FROM habilidade h
WHERE h.id_habilidade IN (
    SELECT id_habilidade FROM vaga_habilidade
    INTERSECT
    SELECT id_habilidade FROM candidato_habilidade
)
ORDER BY h.nome;`,
  },
  {
    numero: 12,
    titulo: 'Demanda por habilidade, incluindo as sem demanda',
    descricao:
      'Listar todas as habilidades cadastradas, com o número de vagas que exigem cada uma, incluindo as habilidades que nenhuma vaga exige (que devem aparecer com contagem zero).',
    tabelas: ['VAGA_HABILIDADE', 'HABILIDADE'],
    recursos_sql: ['RIGHT JOIN', 'COUNT', 'GROUP BY'],
    sql: `SELECT h.nome,
       h.categoria,
       COUNT(vh.id_vaga) AS vagas_que_exigem
FROM vaga_habilidade vh
RIGHT JOIN habilidade h ON h.id_habilidade = vh.id_habilidade
GROUP BY h.id_habilidade, h.nome, h.categoria
ORDER BY vagas_que_exigem DESC, h.nome;`,
  },
];

async function executarConsulta(consulta) {
  const { rows } = await pool.query(consulta.sql);
  return {
    numero: consulta.numero,
    titulo: consulta.titulo,
    descricao: consulta.descricao,
    tabelas: consulta.tabelas,
    recursos_sql: consulta.recursos_sql,
    sql: consulta.sql,
    total_registros: rows.length,
    dados: rows,
  };
}

router.get('/todas', async (_req, res, next) => {
  try {
    const relatorios = await Promise.all(CONSULTAS.map(executarConsulta));
    res.json({
      total_consultas: relatorios.length,
      relatorios,
    });
  } catch (e) { next(e); }
});

router.get('/:numero', async (req, res, next) => {
  try {
    const num = Number(req.params.numero);
    if (!Number.isInteger(num) || num < 1 || num > 12) {
      return res.status(400).json({
        erro: 'Número de relatório inválido. Informe um número de 1 a 12.',
      });
    }
    const consulta = CONSULTAS[num - 1];
    res.json(await executarConsulta(consulta));
  } catch (e) { next(e); }
});

module.exports = router;
