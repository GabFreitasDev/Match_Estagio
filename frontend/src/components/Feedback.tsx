import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({ mensagem = 'Carregando...' }: { mensagem?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 rounded-[12px] border border-hairline bg-surface-soft px-6 py-12 text-sm font-medium text-slate"
    >
      <Loader2 className="h-5 w-5 animate-spin text-primary" />
      <span>{mensagem}</span>
    </div>
  );
}

export function EmptyState({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao: string;
  acao?: ReactNode;
}) {
  return (
    <div className="rounded-[12px] border border-hairline bg-surface-soft px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-ink">{titulo}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate">{descricao}</p>
      {acao && <div className="mt-4 flex justify-center">{acao}</div>}
    </div>
  );
}
