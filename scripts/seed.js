// Popula as 9 tabelas do MatchEstágio com dados fictícios coerentes e idempotentes.
// Uso: npm run db:seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../src/db');

const SENHA_PADRAO = 'Senha@123';

function dataRelativa(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

const EMPRESAS = [
  // 6 empresas PROPRIA (podem logar na API)
  {
    razao_social: 'Accenture Brasil Ltda.',
    cnpj: '90000001000101',
    email: 'rh.accenture@matchestagio.seed',
    setor: 'Consultoria e Tecnologia',
    site: 'https://www.accenture.com/br-pt',
    descricao: 'Consultoria global de tecnologia, cloud e transformação digital com forte presença no Recife.',
    origem_cadastro: 'PROPRIA',
  },
  {
    razao_social: 'Visagio Consultoria e Tecnologia',
    cnpj: '90000002000102',
    email: 'rh.visagio@matchestagio.seed',
    setor: 'Consultoria, Dados e Analytics',
    site: 'https://visagio.com',
    descricao: 'Consultoria de negócios e engenharia de dados focada em otimização e inteligência analítica.',
    origem_cadastro: 'PROPRIA',
  },
  {
    razao_social: 'Segsat Rastreamento e Tecnologia',
    cnpj: '90000003000103',
    email: 'rh.segsat@matchestagio.seed',
    setor: 'IoT e Telemetria',
    site: 'https://www.segsat.com',
    descricao: 'Empresa pernambucana referência em rastreamento veicular, telemetria e plataformas web/mobile.',
    origem_cadastro: 'PROPRIA',
  },
  {
    razao_social: 'MV Sistemas',
    cnpj: '90000004000104',
    email: 'rh.mv@matchestagio.seed',
    setor: 'Healthtech / Saúde Digital',
    site: 'https://www.mv.com.br',
    descricao: 'Líder latino-americana no desenvolvimento de softwares de gestão para saúde, sediada no Recife.',
    origem_cadastro: 'PROPRIA',
  },
  {
    razao_social: 'Ferreira Costa & Cia Ltda.',
    cnpj: '90000005000105',
    email: 'rh.ferreiracosta@matchestagio.seed',
    setor: 'Varejo e E-commerce',
    site: 'https://www.ferreiracosta.com',
    descricao: 'Maior Home Center do Norte e Nordeste, com área própria de sistemas corporativos e e-commerce.',
    origem_cadastro: 'PROPRIA',
  },
  {
    razao_social: 'Neurotech Tecnologia da Informação',
    cnpj: '90000006000106',
    email: 'rh.neurotech@matchestagio.seed',
    setor: 'Inteligência Artificial e Big Data',
    site: 'https://www.neurotech.com.br',
    descricao: 'Especialista em soluções de IA, machine learning e análise de risco para crédito e seguros.',
    origem_cadastro: 'PROPRIA',
  },
  // 3 empresas IMPORTADA (sem login; usadas para vagas EXTERNA)
  {
    razao_social: 'CESAR - Centro de Estudos e Sistemas Avançados do Recife',
    setor: 'Inovação e Pesquisa Aplicada',
    site: 'https://www.cesar.org.br',
    descricao: 'Centro de inovação que desenvolve soluções digitais complexas para grandes empresas.',
    origem_cadastro: 'IMPORTADA',
  },
  {
    razao_social: 'Tempest Security Intelligence',
    setor: 'Cibersegurança',
    site: 'https://www.tempest.com.br',
    descricao: 'Maior empresa de cibersegurança do Brasil, nascida no Porto Digital.',
    origem_cadastro: 'IMPORTADA',
  },
  {
    razao_social: 'Stefanini Brasil',
    setor: 'Serviços e Soluções Digitais',
    site: 'https://stefanini.com',
    descricao: 'Multinacional brasileira de tecnologia com programas recorrentes de estágio remoto.',
    origem_cadastro: 'IMPORTADA',
  },
];

const CANDIDATOS = [
  {
    nome: 'Lucas Almeida Silva',
    email: 'lucas.almeida@aluno.matchestagio.seed',
    curso: 'Ciência da Computação',
    instituicao: 'UFPE',
    periodo_atual: 5,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://github.com/lucas-almeida-demo',
    skills: [
      ['Java', 4, 1.5], ['Spring Boot', 3, 1.0], ['SQL', 4, 1.5],
      ['PostgreSQL', 3, 1.0], ['Git', 4, 1.5], ['Inglês', 3, 2.0],
    ],
  },
  {
    nome: 'Mariana Costa Oliveira',
    email: 'mariana.costa@aluno.matchestagio.seed',
    curso: 'Sistemas de Informação',
    instituicao: 'UFRPE',
    periodo_atual: 4,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://linkedin.com/in/mariana-costa-demo',
    skills: [
      ['Python', 4, 1.5], ['Análise de Dados', 4, 1.0], ['Power BI', 4, 1.0],
      ['SQL', 3, 1.0], ['Excel', 4, 2.0], ['Comunicação', 5, 2.0],
    ],
  },
  {
    nome: 'Pedro Henrique Santos',
    email: 'pedro.henrique@aluno.matchestagio.seed',
    curso: 'Engenharia de Software',
    instituicao: 'CESAR School',
    periodo_atual: 6,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://github.com/pedro-santos-demo',
    skills: [
      ['JavaScript', 4, 2.0], ['TypeScript', 4, 1.5], ['Node.js', 4, 1.5],
      ['React', 3, 1.0], ['APIs REST', 4, 1.5], ['Docker', 3, 0.5],
    ],
  },
  {
    nome: 'Beatriz Ferreira Lima',
    email: 'beatriz.lima@aluno.matchestagio.seed',
    curso: 'Análise e Desenvolvimento de Sistemas',
    instituicao: 'IFPE',
    periodo_atual: 3,
    cidade: 'Olinda',
    uf: 'PE',
    link_perfil: 'https://github.com/beatriz-lima-demo',
    skills: [
      ['HTML/CSS', 4, 1.5], ['JavaScript', 3, 1.0], ['React', 3, 1.0],
      ['Figma', 4, 1.5], ['Git', 3, 1.0], ['Trabalho em Equipe', 4, 1.5],
    ],
  },
  {
    nome: 'Gabriel Souza Pereira',
    email: 'gabriel.pereira@aluno.matchestagio.seed',
    curso: 'Ciência da Computação',
    instituicao: 'UNICAP',
    periodo_atual: 4,
    cidade: 'Jaboatão dos Guararapes',
    uf: 'PE',
    link_perfil: 'https://github.com/gabriel-pereira-demo',
    skills: [
      ['Java', 3, 1.0], ['SQL', 3, 1.0], ['MySQL', 3, 0.5],
      ['Testes de Software', 3, 0.5], ['Git', 3, 1.0],
    ],
  },
  {
    nome: 'Camila Rodrigues Melo',
    email: 'camila.melo@aluno.matchestagio.seed',
    curso: 'Ciência de Dados',
    instituicao: 'UFPE',
    periodo_atual: 5,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://linkedin.com/in/camila-melo-demo',
    skills: [
      ['Python', 5, 2.0], ['SQL', 4, 1.5], ['PostgreSQL', 4, 1.0],
      ['Análise de Dados', 5, 2.0], ['Power BI', 3, 1.0], ['Inglês', 4, 3.0],
    ],
  },
  {
    nome: 'Rafael Barbosa Cunha',
    email: 'rafael.cunha@aluno.matchestagio.seed',
    curso: 'Engenharia da Computação',
    instituicao: 'UPE',
    periodo_atual: 7,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://github.com/rafael-cunha-demo',
    skills: [
      ['C#', 4, 1.5], ['SQL', 4, 1.5], ['APIs REST', 4, 1.5],
      ['Docker', 4, 1.0], ['Git', 4, 2.0], ['Resolução de Problemas', 5, 2.0],
    ],
  },
  {
    nome: 'Larissa Gomes Cavalcanti',
    email: 'larissa.cavalcanti@aluno.matchestagio.seed',
    curso: 'Sistemas de Informação',
    instituicao: 'UFPE',
    periodo_atual: 3,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://linkedin.com/in/larissa-cavalcanti-demo',
    skills: [
      ['Excel', 4, 1.5], ['Power BI', 3, 1.0], ['SQL', 2, 0.5],
      ['Organização', 5, 2.0], ['Metodologias Ágeis', 3, 0.5],
    ],
  },
  {
    nome: 'Matheus Ribeiro Rocha',
    email: 'matheus.rocha@aluno.matchestagio.seed',
    curso: 'Análise e Desenvolvimento de Sistemas',
    instituicao: 'CESAR School',
    periodo_atual: 4,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://github.com/matheus-rocha-demo',
    skills: [
      ['Node.js', 3, 1.0], ['JavaScript', 4, 1.5], ['MongoDB', 3, 1.0],
      ['PostgreSQL', 3, 0.5], ['Git', 4, 1.0], ['Proatividade', 4, 1.5],
    ],
  },
  {
    nome: 'Juliana Martins Dias',
    email: 'juliana.dias@aluno.matchestagio.seed',
    curso: 'Engenharia de Software',
    instituicao: 'UFRPE',
    periodo_atual: 6,
    cidade: 'Paulista',
    uf: 'PE',
    link_perfil: 'https://github.com/juliana-dias-demo',
    skills: [
      ['Testes de Software', 4, 1.5], ['JavaScript', 3, 1.0], ['SQL', 3, 1.0],
      ['Metodologias Ágeis', 4, 1.5], ['Comunicação', 4, 2.0],
    ],
  },
  {
    nome: 'Thiago Nascimento Araújo',
    email: 'thiago.araujo@aluno.matchestagio.seed',
    curso: 'Ciência da Computação',
    instituicao: 'USP',
    periodo_atual: 5,
    cidade: 'São Paulo',
    uf: 'SP',
    link_perfil: 'https://github.com/thiago-araujo-demo',
    skills: [
      ['Python', 4, 1.5], ['Docker', 3, 1.0], ['PostgreSQL', 4, 1.5],
      ['APIs REST', 4, 1.5], ['Inglês', 4, 3.0],
    ],
  },
  {
    nome: 'Sofia Carvalho Monteiro',
    email: 'sofia.monteiro@aluno.matchestagio.seed',
    curso: 'Design Digital / Sistemas',
    instituicao: 'CESAR School',
    periodo_atual: 4,
    cidade: 'Recife',
    uf: 'PE',
    link_perfil: 'https://linkedin.com/in/sofia-monteiro-demo',
    skills: [
      ['Figma', 5, 2.0], ['HTML/CSS', 4, 1.5], ['React', 2, 0.5],
      ['Comunicação', 5, 2.0], ['Espanhol', 3, 2.0],
    ],
  },
];

function montarVagas() {
  return [
    {
      empresa: 'Accenture Brasil Ltda.',
      titulo: 'Estágio em Desenvolvimento Java & Cloud',
      descricao: 'Atuar no desenvolvimento de microsserviços em Java/Spring Boot para clientes do setor financeiro.',
      atividades: 'Implementação de APIs REST, testes unitários, apoio em pipelines CI/CD e participação em dailies.',
      curso_desejado: 'Ciência da Computação',
      periodo_minimo: 4,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1850.0,
      qtd_vagas: 3,
      data_publicacao: dataRelativa(-7),
      prazo_inscricao: dataRelativa(25),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição', 'Plano de Saúde', 'Auxílio Home Office'],
      habilidades: [
        ['Java', 3, true, 9],
        ['Spring Boot', 2, false, 7],
        ['SQL', 3, true, 8],
        ['Git', 2, true, 6],
        ['Inglês', 2, false, 5],
      ],
    },
    {
      empresa: 'Accenture Brasil Ltda.',
      titulo: 'Estágio em Engenharia Front-end React',
      descricao: 'Construção de interfaces acessíveis e responsivas com React e TypeScript.',
      atividades: 'Desenvolvimento de componentes reutilizáveis, integração com APIs REST e revisão de código.',
      curso_desejado: 'Engenharia de Software',
      periodo_minimo: 3,
      modelo_trabalho: 'REMOTO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1750.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-5),
      prazo_inscricao: dataRelativa(20),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Refeição', 'Auxílio Home Office', 'Plano de Saúde'],
      habilidades: [
        ['React', 3, true, 9],
        ['TypeScript', 2, false, 7],
        ['HTML/CSS', 3, true, 7],
        ['Git', 2, true, 5],
      ],
    },
    {
      empresa: 'Visagio Consultoria e Tecnologia',
      titulo: 'Estágio em Ciência de Dados & Analytics',
      descricao: 'Apoiar projetos de modelagem preditiva, ETL e visualização de dados para grandes varejistas.',
      atividades: 'Tratamento de bases em Python/SQL, criação de painéis em Power BI e apresentações executivas.',
      curso_desejado: 'Ciência de Dados',
      periodo_minimo: 4,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 2100.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-10),
      prazo_inscricao: dataRelativa(30),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Refeição', 'Vale Transporte', 'Gympass / Wellhub'],
      habilidades: [
        ['Python', 3, true, 10],
        ['Análise de Dados', 3, true, 9],
        ['SQL', 3, true, 8],
        ['Power BI', 2, false, 7],
        ['Comunicação', 3, false, 5],
      ],
    },
    {
      empresa: 'Visagio Consultoria e Tecnologia',
      titulo: 'Estágio em Business Intelligence',
      descricao: 'Estruturação de indicadores gerenciais e automação de relatórios estratégicos.',
      atividades: 'Modelagem de dados, consultas SQL e construção de dashboards interativos.',
      curso_desejado: 'Sistemas de Informação',
      periodo_minimo: 3,
      modelo_trabalho: 'REMOTO',
      cidade: 'Rio de Janeiro',
      uf: 'RJ',
      carga_horaria_semanal: 30,
      valor_bolsa: 1900.0,
      qtd_vagas: 1,
      data_publicacao: dataRelativa(-3),
      prazo_inscricao: dataRelativa(28),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Refeição', 'Auxílio Home Office'],
      habilidades: [
        ['Power BI', 3, true, 9],
        ['Excel', 3, true, 8],
        ['SQL', 2, false, 7],
      ],
    },
    {
      empresa: 'Segsat Rastreamento e Tecnologia',
      titulo: 'Estágio Back-end Node.js',
      descricao: 'Desenvolvimento e manutenção de APIs de telemetria em tempo real.',
      atividades: 'Criação de endpoints REST em Node.js, integração com PostgreSQL e escrita de testes.',
      curso_desejado: 'Engenharia de Software',
      periodo_minimo: 4,
      modelo_trabalho: 'PRESENCIAL',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1500.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-6),
      prazo_inscricao: dataRelativa(22),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição', 'Seguro de Vida'],
      habilidades: [
        ['Node.js', 3, true, 9],
        ['JavaScript', 3, true, 8],
        ['PostgreSQL', 2, true, 8],
        ['APIs REST', 3, true, 8],
        ['Docker', 1, false, 4],
      ],
    },
    {
      empresa: 'Segsat Rastreamento e Tecnologia',
      titulo: 'Estágio em Qualidade de Software (QA)',
      descricao: 'Garantir a qualidade das entregas web e mobile da plataforma de rastreamento.',
      atividades: 'Elaboração de cenários de teste, testes automatizados e acompanhamento de bugs em sprints.',
      curso_desejado: 'Análise e Desenvolvimento de Sistemas',
      periodo_minimo: 3,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1400.0,
      qtd_vagas: 1,
      data_publicacao: dataRelativa(-4),
      prazo_inscricao: dataRelativa(18),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição'],
      habilidades: [
        ['Testes de Software', 3, true, 10],
        ['Metodologias Ágeis', 2, false, 6],
        ['SQL', 2, false, 5],
      ],
    },
    {
      empresa: 'MV Sistemas',
      titulo: 'Estágio em Desenvolvimento de Sistemas de Saúde',
      descricao: 'Atuar na evolução do prontuário eletrônico usado em hospitais de todo o país.',
      atividades: 'Desenvolvimento em Java, criação de queries SQL otimizadas e suporte a homologações.',
      curso_desejado: 'Ciência da Computação',
      periodo_minimo: 4,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1650.0,
      qtd_vagas: 4,
      data_publicacao: dataRelativa(-8),
      prazo_inscricao: dataRelativa(35),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição', 'Plano de Saúde', 'Day Off de Aniversário'],
      habilidades: [
        ['Java', 3, true, 9],
        ['SQL', 3, true, 9],
        ['APIs REST', 2, false, 7],
        ['Git', 2, true, 5],
      ],
    },
    {
      empresa: 'MV Sistemas',
      titulo: 'Estágio em Banco de Dados PostgreSQL',
      descricao: 'Apoio na modelagem relacional, tuning de consultas e migrações de dados hospitalares.',
      atividades: 'Escrita de scripts SQL, análise de planos de execução e criação de views.',
      curso_desejado: 'Sistemas de Informação',
      periodo_minimo: 4,
      modelo_trabalho: 'PRESENCIAL',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1600.0,
      qtd_vagas: 1,
      data_publicacao: dataRelativa(-15),
      prazo_inscricao: dataRelativa(15),
      status_vaga: 'PAUSADA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição', 'Plano de Saúde'],
      habilidades: [
        ['PostgreSQL', 3, true, 10],
        ['SQL', 4, true, 10],
        ['Organização', 3, false, 5],
      ],
    },
    {
      empresa: 'Ferreira Costa & Cia Ltda.',
      titulo: 'Estágio em Sistemas Corporativos & E-commerce',
      descricao: 'Suporte evolutivo ao portal de e-commerce e integrações com ERP.',
      atividades: 'Desenvolvimento full-stack com C# e React, além de manutenção em APIs internas.',
      curso_desejado: 'Engenharia da Computação',
      periodo_minimo: 4,
      modelo_trabalho: 'PRESENCIAL',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1550.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-2),
      prazo_inscricao: dataRelativa(27),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição', 'Desconto em Produtos'],
      habilidades: [
        ['C#', 2, true, 8],
        ['SQL', 3, true, 8],
        ['APIs REST', 2, false, 6],
        ['Git', 2, false, 5],
      ],
    },
    {
      empresa: 'Ferreira Costa & Cia Ltda.',
      titulo: 'Estágio em UX/UI Design para E-commerce',
      descricao: 'Prototipação de fluxos de compra e melhorias de usabilidade no app e site.',
      atividades: 'Criação de protótipos no Figma, testes com usuários e handoff para devs.',
      curso_desejado: 'Design Digital / Sistemas',
      periodo_minimo: 3,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 25,
      valor_bolsa: 1450.0,
      qtd_vagas: 1,
      data_publicacao: null,
      prazo_inscricao: null,
      status_vaga: 'RASCUNHO',
      origem: 'INTERNA',
      beneficios: ['Vale Transporte', 'Vale Refeição'],
      habilidades: [
        ['Figma', 4, true, 10],
        ['HTML/CSS', 2, false, 6],
        ['Comunicação', 3, false, 5],
      ],
    },
    {
      empresa: 'Neurotech Tecnologia da Informação',
      titulo: 'Estágio em Engenharia de Dados & Python',
      descricao: 'Construção de pipelines de dados escaláveis para motores de decisão com IA.',
      atividades: 'Desenvolvimento em Python, Docker e bancos relacionais/NoSQL.',
      curso_desejado: 'Ciência da Computação',
      periodo_minimo: 5,
      modelo_trabalho: 'REMOTO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 2200.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-1),
      prazo_inscricao: dataRelativa(40),
      status_vaga: 'ABERTA',
      origem: 'INTERNA',
      beneficios: ['Vale Refeição', 'Auxílio Home Office', 'Plano de Saúde', 'Gympass / Wellhub'],
      habilidades: [
        ['Python', 4, true, 10],
        ['PostgreSQL', 3, true, 8],
        ['Docker', 2, false, 7],
        ['APIs REST', 3, false, 6],
        ['Inglês', 3, false, 5],
      ],
    },
    {
      empresa: 'Neurotech Tecnologia da Informação',
      titulo: 'Estágio em Pesquisa Aplicada de Machine Learning (Turma Anterior)',
      descricao: 'Vaga da edição anterior do programa de estágios em IA da Neurotech.',
      atividades: 'Experimentação de modelos supervisionados e avaliação de métricas.',
      curso_desejado: 'Ciência de Dados',
      periodo_minimo: 5,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 2000.0,
      qtd_vagas: 1,
      data_publicacao: dataRelativa(-40),
      prazo_inscricao: dataRelativa(-10),
      status_vaga: 'ENCERRADA',
      origem: 'INTERNA',
      beneficios: ['Vale Refeição', 'Plano de Saúde'],
      habilidades: [
        ['Python', 4, true, 10],
        ['Análise de Dados', 3, true, 8],
      ],
    },
    // 3 vagas EXTERNA (empresas IMPORTADA)
    {
      empresa: 'CESAR - Centro de Estudos e Sistemas Avançados do Recife',
      titulo: 'Estágio em Desenvolvimento Full-Stack (Externo)',
      descricao: 'Programa de estágio do CESAR importado da Gupy para atuação em squads multidisciplinares.',
      atividades: 'Desenvolvimento web com TypeScript, React e Node.js em projetos de inovação.',
      curso_desejado: 'Ciência da Computação',
      periodo_minimo: 4,
      modelo_trabalho: 'HIBRIDO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 1800.0,
      qtd_vagas: 3,
      data_publicacao: dataRelativa(-4),
      prazo_inscricao: dataRelativa(25),
      status_vaga: 'ABERTA',
      origem: 'EXTERNA',
      importadorEmail: 'pedro.henrique@aluno.matchestagio.seed',
      plataforma_origem: 'Gupy',
      url_origem: 'https://cesar.gupy.io/jobs/estagio-fullstack-seed-001',
      beneficios: ['Vale Refeição', 'Plano de Saúde'],
      habilidades: [
        ['TypeScript', 3, true, 8],
        ['React', 3, true, 8],
        ['Node.js', 2, false, 7],
        ['Metodologias Ágeis', 2, false, 5],
      ],
    },
    {
      empresa: 'Tempest Security Intelligence',
      titulo: 'Estágio em Segurança da Informação & AppSec (Externo)',
      descricao: 'Vaga importada do LinkedIn para atuar com análise de vulnerabilidades em aplicações web.',
      atividades: 'Revisão de código seguro, testes de APIs e automação em Python.',
      curso_desejado: 'Engenharia da Computação',
      periodo_minimo: 5,
      modelo_trabalho: 'REMOTO',
      cidade: 'Recife',
      uf: 'PE',
      carga_horaria_semanal: 30,
      valor_bolsa: 2000.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-3),
      prazo_inscricao: dataRelativa(20),
      status_vaga: 'ABERTA',
      origem: 'EXTERNA',
      importadorEmail: 'thiago.araujo@aluno.matchestagio.seed',
      plataforma_origem: 'LinkedIn',
      url_origem: 'https://www.linkedin.com/jobs/view/tempest-appsec-seed-002',
      beneficios: ['Vale Refeição', 'Auxílio Home Office'],
      habilidades: [
        ['Python', 3, true, 8],
        ['APIs REST', 3, true, 8],
        ['Inglês', 3, false, 6],
      ],
    },
    {
      empresa: 'Stefanini Brasil',
      titulo: 'Estágio em Suporte e Desenvolvimento Back-end (Externo)',
      descricao: 'Oportunidade remota importada para atendimento técnico e evolução de APIs corporativas.',
      atividades: 'Análise de logs, consultas SQL e correções em serviços Java/Node.',
      curso_desejado: 'Sistemas de Informação',
      periodo_minimo: 3,
      modelo_trabalho: 'REMOTO',
      cidade: 'São Paulo',
      uf: 'SP',
      carga_horaria_semanal: 30,
      valor_bolsa: 1500.0,
      qtd_vagas: 2,
      data_publicacao: dataRelativa(-2),
      prazo_inscricao: dataRelativa(19),
      status_vaga: 'ABERTA',
      origem: 'EXTERNA',
      importadorEmail: 'lucas.almeida@aluno.matchestagio.seed',
      plataforma_origem: 'Indeed',
      url_origem: 'https://br.indeed.com/viewjob?jk=stefanini-backend-seed-003',
      beneficios: ['Vale Refeição', 'Seguro de Vida'],
      habilidades: [
        ['SQL', 3, true, 8],
        ['Git', 2, true, 6],
        ['Resolução de Problemas', 3, false, 6],
      ],
    },
  ];
}

const CANDIDATURAS = [
  // Lucas Almeida (Java/SQL forte)
  { email: 'lucas.almeida@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Desenvolvimento Java & Cloud', status: 'ENTREVISTA', posicao: 0, taxa: 94.5 },
  { email: 'lucas.almeida@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Desenvolvimento de Sistemas de Saúde', status: 'APLICADA', posicao: 0, taxa: 91.0 },
  { email: 'lucas.almeida@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Suporte e Desenvolvimento Back-end (Externo)', status: 'SALVA', posicao: 0, taxa: 78.0 },
  // Mariana Costa (Dados/Python/BI forte)
  { email: 'mariana.costa@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Ciência de Dados & Analytics', status: 'TESTES', posicao: 0, taxa: 92.3 },
  { email: 'mariana.costa@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Business Intelligence', status: 'APLICADA', posicao: 0, taxa: 95.0 },
  // Pedro Henrique (JS/TS/Node/React forte)
  { email: 'pedro.henrique@aluno.matchestagio.seed', vagaTitulo: 'Estágio Back-end Node.js', status: 'FINALIZADA', posicao: 0, taxa: 96.0 },
  { email: 'pedro.henrique@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Desenvolvimento Full-Stack (Externo)', status: 'ENTREVISTA', posicao: 0, taxa: 89.5 },
  { email: 'pedro.henrique@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Engenharia Front-end React', status: 'SALVA', posicao: 0, taxa: 84.0 },
  // Beatriz Ferreira (Front/Figma)
  { email: 'beatriz.lima@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Engenharia Front-end React', status: 'APLICADA', posicao: 0, taxa: 79.5 },
  { email: 'beatriz.lima@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Desenvolvimento Full-Stack (Externo)', status: 'SALVA', posicao: 0, taxa: 62.0 },
  // Gabriel Souza (Java/QA)
  { email: 'gabriel.pereira@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Qualidade de Software (QA)', status: 'TESTES', posicao: 0, taxa: 76.0 },
  { email: 'gabriel.pereira@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Desenvolvimento Java & Cloud', status: 'SALVA', posicao: 0, taxa: null },
  // Camila Rodrigues (Python/Dados/SQL forte)
  { email: 'camila.melo@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Engenharia de Dados & Python', status: 'ENTREVISTA', posicao: 0, taxa: 93.0 },
  { email: 'camila.melo@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Ciência de Dados & Analytics', status: 'FINALIZADA', posicao: 0, taxa: 95.5 },
  { email: 'camila.melo@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Pesquisa Aplicada de Machine Learning (Turma Anterior)', status: 'FINALIZADA', posicao: 1, taxa: 97.0 },
  // Rafael Barbosa (C#/SQL/Docker)
  { email: 'rafael.cunha@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Sistemas Corporativos & E-commerce', status: 'APLICADA', posicao: 0, taxa: 94.0 },
  { email: 'rafael.cunha@aluno.matchestagio.seed', vagaTitulo: 'Estágio Back-end Node.js', status: 'SALVA', posicao: 0, taxa: 58.5 },
  // Larissa Gomes (Excel/Power BI)
  { email: 'larissa.cavalcanti@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Business Intelligence', status: 'TESTES', posicao: 0, taxa: 88.0 },
  // Matheus Ribeiro (Node/JS/Postgres)
  { email: 'matheus.rocha@aluno.matchestagio.seed', vagaTitulo: 'Estágio Back-end Node.js', status: 'APLICADA', posicao: 0, taxa: 83.0 },
  { email: 'matheus.rocha@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Suporte e Desenvolvimento Back-end (Externo)', status: 'SALVA', posicao: 0, taxa: null },
  // Juliana Martins (QA/Ágil)
  { email: 'juliana.dias@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Qualidade de Software (QA)', status: 'ENTREVISTA', posicao: 0, taxa: 91.5 },
  // Thiago Nascimento (Python/Docker/AppSec)
  { email: 'thiago.araujo@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Segurança da Informação & AppSec (Externo)', status: 'TESTES', posicao: 0, taxa: 90.0 },
  { email: 'thiago.araujo@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Engenharia de Dados & Python', status: 'APLICADA', posicao: 0, taxa: 86.0 },
  // Sofia Carvalho (Figma/HTML/CSS)
  { email: 'sofia.monteiro@aluno.matchestagio.seed', vagaTitulo: 'Estágio em Engenharia Front-end React', status: 'SALVA', posicao: 0, taxa: 54.0 },
];

const RESUMOS_DUVIDAS = [
  {
    vagaTitulo: 'Estágio em Desenvolvimento Java & Cloud',
    empresa: 'Accenture Brasil Ltda.',
    tema_principal: 'Modelo híbrido e horário das aulas na faculdade',
    texto_resumo: 'Candidatos perguntam com frequência quantos dias presenciais são exigidos por semana e se há flexibilidade de horário em semana de provas.',
    qtd_duvidas: 7,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: 'O modelo híbrido prevê 2 dias presenciais no escritório do Recife (Porto Digital) e temos flexibilidade de horário para provas e TCC.',
  },
  {
    vagaTitulo: 'Estágio em Ciência de Dados & Analytics',
    empresa: 'Visagio Consultoria e Tecnologia',
    tema_principal: 'Nível de Python e conhecimento prévio em Power BI',
    texto_resumo: 'Dúvidas recorrentes sobre a necessidade de portfólio prévio em Machine Learning ou se basta domínio de pandas e consultas SQL.',
    qtd_duvidas: 5,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: 'Para esta vaga, domínio sólido de SQL e manipulação de dados em Python (pandas) já são suficientes; Power BI pode ser aprofundado no onboarding.',
  },
  {
    vagaTitulo: 'Estágio em Desenvolvimento de Sistemas de Saúde',
    empresa: 'MV Sistemas',
    tema_principal: 'Possibilidade de efetivação após 1 ano de estágio',
    texto_resumo: 'Estudantes questionam sobre trilha de carreira, mentoria técnica e taxa de efetivação ao término do contrato.',
    qtd_duvidas: 6,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: 'Sim! O programa da MV conta com avaliações semestrais e plano de efetivação para Desenvolvedor Júnior conforme desempenho e disponibilidade de vaga.',
  },
  {
    vagaTitulo: 'Estágio Back-end Node.js',
    empresa: 'Segsat Rastreamento e Tecnologia',
    tema_principal: 'Etapa de desafio técnico no processo seletivo',
    texto_resumo: 'Candidatos querem saber se o teste técnico envolve construir uma API completa com Docker ou apenas lógica e SQL.',
    qtd_duvidas: 4,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: null,
  },
  {
    vagaTitulo: 'Estágio em Engenharia de Dados & Python',
    empresa: 'Neurotech Tecnologia da Informação',
    tema_principal: 'Equipamento fornecido para trabalho remoto',
    texto_resumo: 'Perguntas sobre envio de notebook corporativo e ajuda de custo para internet/energia.',
    qtd_duvidas: 3,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: null,
  },
  {
    vagaTitulo: 'Estágio em Sistemas Corporativos & E-commerce',
    empresa: 'Ferreira Costa & Cia Ltda.',
    tema_principal: 'Localização do escritório e fretado/vale transporte',
    texto_resumo: 'Dúvidas sobre em qual unidade do Recife o time de TI atua presencialmente.',
    qtd_duvidas: 3,
    modelo_ia: 'gemini-2.5-flash',
    resposta_oficial: null,
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    const { rows: habRows } = await client.query('SELECT id_habilidade, nome FROM habilidade');
    if (!habRows.length) {
      throw new Error('Tabela habilidade vazia. Rode "npm run db:init" antes do seed.');
    }
    const habMap = new Map(habRows.map((h) => [h.nome, h.id_habilidade]));
    const getHab = (nome) => {
      const id = habMap.get(nome);
      if (!id) throw new Error(`Habilidade não encontrada no banco: ${nome}`);
      return id;
    };

    const senhaHash = await bcrypt.hash(SENHA_PADRAO, 10);

    await client.query('BEGIN');

    // 1. Empresas (9 empresas)
    const empresaIds = new Map();
    let novasEmpresas = 0;
    for (const e of EMPRESAS) {
      let row;
      if (e.origem_cadastro === 'PROPRIA') {
        const res = await client.query('SELECT id_empresa FROM empresa WHERE email = $1', [e.email]);
        row = res.rows[0];
        if (!row) {
          const ins = await client.query(
            `INSERT INTO empresa (razao_social, cnpj, email, senha_hash, setor, site, descricao, origem_cadastro)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'PROPRIA') RETURNING id_empresa`,
            [e.razao_social, e.cnpj, e.email, senhaHash, e.setor, e.site, e.descricao]
          );
          row = ins.rows[0];
          novasEmpresas++;
        }
      } else {
        const res = await client.query(
          "SELECT id_empresa FROM empresa WHERE razao_social = $1 AND origem_cadastro = 'IMPORTADA'",
          [e.razao_social]
        );
        row = res.rows[0];
        if (!row) {
          const ins = await client.query(
            `INSERT INTO empresa (razao_social, setor, site, descricao, origem_cadastro)
             VALUES ($1,$2,$3,$4,'IMPORTADA') RETURNING id_empresa`,
            [e.razao_social, e.setor, e.site, e.descricao]
          );
          row = ins.rows[0];
          novasEmpresas++;
        }
      }
      empresaIds.set(e.razao_social, row.id_empresa);
    }

    // 2. Candidatos (12) + candidato_habilidade
    const candidatoIds = new Map();
    let novosCandidatos = 0;
    for (const c of CANDIDATOS) {
      const res = await client.query('SELECT id_candidato FROM candidato WHERE email = $1', [c.email]);
      let row = res.rows[0];
      if (!row) {
        const ins = await client.query(
          `INSERT INTO candidato (nome, email, senha_hash, curso, instituicao, periodo_atual, cidade, uf, link_perfil, aceite_lgpd)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE) RETURNING id_candidato`,
          [c.nome, c.email, senhaHash, c.curso, c.instituicao, c.periodo_atual, c.cidade, c.uf, c.link_perfil]
        );
        row = ins.rows[0];
        novosCandidatos++;
      }
      candidatoIds.set(c.email, row.id_candidato);

      for (const [habNome, nivel, anos] of c.skills) {
        await client.query(
          `INSERT INTO candidato_habilidade (id_candidato, id_habilidade, nivel, anos_experiencia)
           VALUES ($1,$2,$3,$4) ON CONFLICT (id_candidato, id_habilidade) DO NOTHING`,
          [row.id_candidato, getHab(habNome), nivel, anos]
        );
      }
    }

    // 3. Vagas (15) + vaga_beneficio + vaga_habilidade
    const vagaIds = new Map();
    let novasVagas = 0;
    for (const v of montarVagas()) {
      const idEmpresa = empresaIds.get(v.empresa);
      let row;
      if (v.origem === 'EXTERNA') {
        const res = await client.query('SELECT id_vaga FROM vaga WHERE url_origem = $1', [v.url_origem]);
        row = res.rows[0];
      } else {
        const res = await client.query('SELECT id_vaga FROM vaga WHERE id_empresa = $1 AND titulo = $2', [idEmpresa, v.titulo]);
        row = res.rows[0];
      }

      if (!row) {
        const idImportador = v.importadorEmail ? candidatoIds.get(v.importadorEmail) : null;
        const ins = await client.query(
          `INSERT INTO vaga (
             id_empresa, id_candidato_importador, titulo, descricao, atividades,
             curso_desejado, periodo_minimo, modelo_trabalho, cidade, uf,
             carga_horaria_semanal, valor_bolsa, qtd_vagas, data_publicacao, prazo_inscricao,
             status_vaga, origem, plataforma_origem, url_origem, data_importacao
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
           RETURNING id_vaga`,
          [
            idEmpresa, idImportador, v.titulo, v.descricao, v.atividades,
            v.curso_desejado, v.periodo_minimo, v.modelo_trabalho, v.cidade, v.uf,
            v.carga_horaria_semanal, v.valor_bolsa, v.qtd_vagas, v.data_publicacao, v.prazo_inscricao,
            v.status_vaga, v.origem,
            v.origem === 'EXTERNA' ? v.plataforma_origem : null,
            v.origem === 'EXTERNA' ? v.url_origem : null,
            v.origem === 'EXTERNA' ? new Date() : null,
          ]
        );
        row = ins.rows[0];
        novasVagas++;
      }
      vagaIds.set(v.titulo, row.id_vaga);

      for (const b of v.beneficios) {
        await client.query(
          `INSERT INTO vaga_beneficio (id_vaga, beneficio) VALUES ($1,$2) ON CONFLICT (id_vaga, beneficio) DO NOTHING`,
          [row.id_vaga, b]
        );
      }
      for (const [habNome, nivelMin, obrig, peso] of v.habilidades) {
        await client.query(
          `INSERT INTO vaga_habilidade (id_vaga, id_habilidade, nivel_minimo, obrigatoria, peso_match)
           VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id_vaga, id_habilidade) DO NOTHING`,
          [row.id_vaga, getHab(habNome), nivelMin, obrig, peso]
        );
      }
    }

    // 4. Candidaturas (24)
    let novasCandidaturas = 0;
    for (const cd of CANDIDATURAS) {
      const idCandidato = candidatoIds.get(cd.email);
      const idVaga = vagaIds.get(cd.vagaTitulo);
      const ins = await client.query(
        `INSERT INTO candidatura (id_candidato, id_vaga, status, posicao_kanban, taxa_match)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id_candidato, id_vaga) DO NOTHING`,
        [idCandidato, idVaga, cd.status, cd.posicao, cd.taxa]
      );
      novasCandidaturas += ins.rowCount;
    }

    // 5. Resumo de Dúvidas (6)
    let novosResumos = 0;
    for (const r of RESUMOS_DUVIDAS) {
      const idVaga = vagaIds.get(r.vagaTitulo);
      const existe = await client.query(
        'SELECT 1 FROM resumo_duvidas WHERE id_vaga = $1 AND tema_principal = $2',
        [idVaga, r.tema_principal]
      );
      if (existe.rowCount === 0) {
        const respondida = Boolean(r.resposta_oficial);
        const idEmpresaResp = respondida ? empresaIds.get(r.empresa) : null;
        await client.query(
          `INSERT INTO resumo_duvidas (
             id_vaga, id_empresa_resposta, texto_resumo, tema_principal, qtd_duvidas,
             modelo_ia, resposta_oficial, respondido_em
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            idVaga,
            idEmpresaResp,
            r.texto_resumo,
            r.tema_principal,
            r.qtd_duvidas,
            r.modelo_ia,
            r.resposta_oficial,
            respondida ? new Date() : null,
          ]
        );
        novosResumos++;
      }
    }

    await client.query('COMMIT');
    console.log('Seed concluído com sucesso!');
    console.log(`Novos registros inseridos -> empresas: ${novasEmpresas}, candidatos: ${novosCandidatos}, vagas: ${novasVagas}, candidaturas: ${novasCandidaturas}, resumos_duvidas: ${novosResumos}`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Erro ao executar seed:', e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
