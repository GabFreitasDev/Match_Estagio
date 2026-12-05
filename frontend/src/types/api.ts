export type TipoUsuario = 'CANDIDATO' | 'EMPRESA';
export type ModeloTrabalho = 'PRESENCIAL' | 'HIBRIDO' | 'REMOTO';
export type StatusVaga = 'RASCUNHO' | 'ABERTA' | 'PAUSADA' | 'ENCERRADA';
export type OrigemVaga = 'INTERNA' | 'EXTERNA';
export type CategoriaHabilidade = 'TECNICA' | 'COMPORTAMENTAL' | 'IDIOMA';
export type StatusKanban = 'SALVA' | 'APLICADA' | 'TESTES' | 'ENTREVISTA' | 'FINALIZADA';

export interface Empresa {
  id_empresa: number;
  razao_social: string;
  cnpj?: string | null;
  email?: string | null;
  setor?: string | null;
  site?: string | null;
  descricao?: string | null;
}

export interface Habilidade {
  id_habilidade: number;
  nome: string;
  categoria: CategoriaHabilidade;
}

export interface CandidatoHabilidade {
  id_habilidade: number;
  nome: string;
  categoria: CategoriaHabilidade;
  nivel: number;
  anos_experiencia: number;
}

export interface Candidato {
  id_candidato: number;
  nome: string;
  email: string;
  curso: string;
  instituicao?: string | null;
  periodo_atual?: number | null;
  cidade?: string | null;
  uf?: string | null;
  link_perfil?: string | null;
  aceite_lgpd?: boolean;
  habilidades?: CandidatoHabilidade[];
}

export interface VagaHabilidade {
  id_habilidade: number;
  nome: string;
  categoria: CategoriaHabilidade;
  nivel_minimo: number;
  obrigatoria: boolean;
  peso_match: number;
}

export interface Vaga {
  id_vaga: number;
  id_empresa: number;
  id_candidato_importador?: number | null;
  empresa_nome: string;
  titulo: string;
  descricao?: string | null;
  atividades?: string | null;
  curso_desejado?: string | null;
  periodo_minimo?: number | null;
  modelo_trabalho?: ModeloTrabalho | null;
  cidade?: string | null;
  uf?: string | null;
  carga_horaria_semanal?: number | null;
  valor_bolsa?: number | null;
  qtd_vagas: number;
  data_publicacao?: string | null;
  prazo_inscricao?: string | null;
  status_vaga: StatusVaga;
  origem: OrigemVaga;
  plataforma_origem?: string | null;
  url_origem?: string | null;
  data_importacao?: string | null;
  beneficios: string[];
  habilidades: VagaHabilidade[];
}

export interface DetalhesMatch {
  habilidades_atendidas: Array<{
    id_habilidade: number;
    nome: string;
    nivel_candidato: number;
    nivel_minimo: number;
    peso_match: number;
  }>;
  habilidades_parciais: Array<{
    id_habilidade: number;
    nome: string;
    nivel_candidato: number;
    nivel_minimo: number;
    peso_match: number;
  }>;
  habilidades_faltantes: Array<{
    id_habilidade: number;
    nome: string;
    nivel_minimo: number;
    obrigatoria: boolean;
    peso_match: number;
  }>;
  curso_compativel: boolean;
  periodo_compativel: boolean | null;
  localizacao_compativel: boolean | null;
}

export interface VagaRecomendada extends Vaga {
  id_candidatura: number | null;
  status_candidatura: StatusKanban | null;
  ja_candidatado: boolean;
  taxa_match: number;
  detalhes_match: DetalhesMatch;
}

export interface VagasListResponse {
  total: number;
  page: number;
  limit: number;
  vagas: Vaga[];
}

export interface VagasRecomendadasResponse {
  total: number;
  page: number;
  limit: number;
  candidato_habilidades_qtd: number;
  vagas: VagaRecomendada[];
}

export interface Candidatura {
  id_candidatura: number;
  id_candidato: number;
  id_vaga: number;
  status: StatusKanban;
  posicao_kanban: number;
  taxa_match: number | null;
  data_candidatura: string;
  data_atualizacao: string;
  vaga_titulo: string;
  curso_desejado?: string | null;
  modelo_trabalho?: ModeloTrabalho | null;
  cidade?: string | null;
  uf?: string | null;
  valor_bolsa?: number | null;
  prazo_inscricao?: string | null;
  status_vaga: StatusVaga;
  origem: OrigemVaga;
  plataforma_origem?: string | null;
  url_origem?: string | null;
  id_empresa: number;
  empresa_nome: string;
}

export interface KanbanResponse {
  colunas: Record<StatusKanban, Candidatura[]>;
  resumo: {
    total: number;
    por_status: Record<StatusKanban, number>;
  };
}

export interface CandidaturaVagaEmpresa {
  id_candidatura: number;
  id_vaga: number;
  status: StatusKanban;
  posicao_kanban: number;
  taxa_match: number | null;
  data_candidatura: string;
  data_atualizacao: string;
  candidato: Candidato;
  habilidades_candidato: CandidatoHabilidade[];
}

export interface VagaCandidaturasResponse {
  id_vaga: number;
  titulo: string;
  total: number;
  candidaturas: CandidaturaVagaEmpresa[];
}

export interface ResumoDuvida {
  id_resumo: number;
  id_vaga: number;
  vaga_titulo?: string;
  status_vaga?: StatusVaga;
  id_empresa_resposta?: number | null;
  empresa_resposta_nome?: string | null;
  texto_resumo: string;
  tema_principal: string;
  qtd_duvidas: number;
  modelo_ia: string;
  gerado_em: string;
  resposta_oficial?: string | null;
  respondido_em?: string | null;
}

export interface RelatorioSQL {
  numero: number;
  titulo: string;
  descricao: string;
  tabelas: string[];
  recursos_sql: string[];
  sql: string;
  total_registros: number;
  dados: Array<Record<string, unknown>>;
}

export interface RelatoriosTodasResponse {
  total_consultas: number;
  relatorios: RelatorioSQL[];
}
