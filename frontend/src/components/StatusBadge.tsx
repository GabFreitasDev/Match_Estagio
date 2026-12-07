import type { StatusKanban, StatusVaga } from '../types/api';
import { LABEL_KANBAN, LABEL_STATUS_VAGA } from '../lib/format';

const ESTILO_VAGA: Record<StatusVaga, string> = {
  ABERTA: 'bg-card-tint-mint text-brand-green',
  PAUSADA: 'bg-card-tint-peach text-brand-orange-deep',
  RASCUNHO: 'bg-card-tint-gray text-charcoal',
  ENCERRADA: 'bg-card-tint-rose text-brand-pink-deep',
};

const ESTILO_KANBAN: Record<StatusKanban, string> = {
  SALVA: 'bg-card-tint-gray text-charcoal',
  APLICADA: 'bg-card-tint-sky text-link-blue-pressed',
  TESTES: 'bg-card-tint-lavender text-brand-purple-800',
  ENTREVISTA: 'bg-card-tint-peach text-brand-orange-deep',
  FINALIZADA: 'bg-card-tint-mint text-brand-green',
};

export function BadgeStatusVaga({ status }: { status: StatusVaga }) {
  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-[6px] px-2 py-0.5 text-[13px] font-semibold ${ESTILO_VAGA[status]}`}
    >
      {LABEL_STATUS_VAGA[status]}
    </span>
  );
}

export function BadgeStatusKanban({ status }: { status: StatusKanban }) {
  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center rounded-[6px] px-2 py-0.5 text-[13px] font-semibold ${ESTILO_KANBAN[status]}`}
    >
      {LABEL_KANBAN[status]}
    </span>
  );
}

export function BadgeMatch({ taxa }: { taxa: number | null | undefined }) {
  if (taxa === null || taxa === undefined) return null;
  const valor = Number(taxa);
  const classe =
    valor >= 80
      ? 'bg-card-tint-mint text-brand-green'
      : valor >= 55
        ? 'bg-card-tint-lavender text-brand-purple-800'
        : 'bg-card-tint-peach text-brand-orange-deep';

  return (
    <span
      className={`tabular-nums inline-flex shrink-0 whitespace-nowrap items-center rounded-full px-2.5 py-1 text-[13px] font-semibold ${classe}`}
    >
      {new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(valor)}% match
    </span>
  );
}
