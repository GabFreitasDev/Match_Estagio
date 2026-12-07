import type { CategoriaHabilidade, ModeloTrabalho, StatusKanban, StatusVaga } from '../types/api';

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const formatadorNumero = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
});

const formatadorData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'UTC',
});

const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export function formatarMoeda(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return 'A combinar';
  const num = Number(valor);
  if (!Number.isFinite(num)) return String(valor);
  return formatadorMoeda.format(num);
}

export function formatarNumero(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  const num = Number(valor);
  if (!Number.isFinite(num)) return String(valor);
  return formatadorNumero.format(num);
}

export function formatarPercentual(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  const num = Number(valor);
  if (!Number.isFinite(num)) return '—';
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(num)}%`;
}

export function formatarData(valor: string | null | undefined): string {
  if (!valor) return '—';
  const match = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return formatadorData.format(dt);
  }
  const dt = new Date(valor);
  return Number.isNaN(dt.getTime()) ? String(valor) : formatadorData.format(dt);
}

export function formatarDataHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  const dt = new Date(valor);
  return Number.isNaN(dt.getTime()) ? String(valor) : formatadorDataHora.format(dt);
}

export const LABEL_MODELO: Record<ModeloTrabalho, string> = {
  PRESENCIAL: 'Presencial',
  HIBRIDO: 'Híbrido',
  REMOTO: 'Remoto',
};

export const LABEL_STATUS_VAGA: Record<StatusVaga, string> = {
  RASCUNHO: 'Rascunho',
  ABERTA: 'Aberta',
  PAUSADA: 'Pausada',
  ENCERRADA: 'Encerrada',
};

export const LABEL_CATEGORIA: Record<CategoriaHabilidade, string> = {
  TECNICA: 'Técnica',
  COMPORTAMENTAL: 'Comportamental',
  IDIOMA: 'Idioma',
};

export const ETAPAS_KANBAN: StatusKanban[] = [
  'SALVA',
  'APLICADA',
  'TESTES',
  'ENTREVISTA',
  'FINALIZADA',
];

export const LABEL_KANBAN: Record<StatusKanban, string> = {
  SALVA: 'Salva',
  APLICADA: 'Aplicada',
  TESTES: 'Testes',
  ENTREVISTA: 'Entrevista',
  FINALIZADA: 'Finalizada',
};

export function proximaEtapaKanban(atual: StatusKanban): StatusKanban | null {
  const idx = ETAPAS_KANBAN.indexOf(atual);
  if (idx === -1 || idx >= ETAPAS_KANBAN.length - 1) return null;
  return ETAPAS_KANBAN[idx + 1];
}

export function podeAvancarKanban(origem: StatusKanban, destino: StatusKanban): boolean {
  const iOrigem = ETAPAS_KANBAN.indexOf(origem);
  const iDestino = ETAPAS_KANBAN.indexOf(destino);
  return iOrigem !== -1 && iDestino === iOrigem + 1;
}
