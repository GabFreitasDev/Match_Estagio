import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastTipo = 'sucesso' | 'erro' | 'aviso' | 'info';

interface ToastItem {
  id: number;
  tipo: ToastTipo;
  mensagem: string;
}

interface ToastContextValue {
  mostrarToast: (tipo: ToastTipo, mensagem: string) => void;
  sucesso: (mensagem: string) => void;
  erro: (mensagem: string) => void;
  aviso: (mensagem: string) => void;
  info: (mensagem: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let proximoId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remover = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostrarToast = useCallback(
    (tipo: ToastTipo, mensagem: string) => {
      const id = proximoId++;
      setToasts((prev) => [...prev.slice(-3), { id, tipo, mensagem }]);
      window.setTimeout(() => remover(id), 5500);
    },
    [remover]
  );

  const sucesso = useCallback((m: string) => mostrarToast('sucesso', m), [mostrarToast]);
  const erro = useCallback((m: string) => mostrarToast('erro', m), [mostrarToast]);
  const aviso = useCallback((m: string) => mostrarToast('aviso', m), [mostrarToast]);
  const info = useCallback((m: string) => mostrarToast('info', m), [mostrarToast]);

  const estiloPorTipo: Record<ToastTipo, string> = {
    sucesso: 'border-semantic-success/40 bg-card-tint-mint text-ink',
    erro: 'border-semantic-error/40 bg-card-tint-rose text-ink',
    aviso: 'border-semantic-warning/40 bg-card-tint-peach text-ink',
    info: 'border-hairline-strong bg-surface text-ink',
  };

  const renderIcone = (tipo: ToastTipo) => {
    if (tipo === 'sucesso') return <CheckCircle2 className="h-5 w-5 shrink-0 text-semantic-success" />;
    if (tipo === 'erro') return <XCircle className="h-5 w-5 shrink-0 text-semantic-error" />;
    if (tipo === 'aviso') return <AlertTriangle className="h-5 w-5 shrink-0 text-semantic-warning" />;
    return <Info className="h-5 w-5 shrink-0 text-link-blue" />;
  };

  return (
    <ToastContext.Provider value={{ mostrarToast, sucesso, erro, aviso, info }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-md flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tipo === 'erro' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-[10px] border px-4 py-3 text-sm font-medium shadow-[0_8px_24px_-4px_rgba(15,15,15,0.12)] ${estiloPorTipo[t.tipo]}`}
          >
            {renderIcone(t.tipo)}
            <p className="flex-1 leading-snug">{t.mensagem}</p>
            <button
              type="button"
              onClick={() => remover(t.id)}
              aria-label="Fechar notificação"
              className="rounded p-0.5 text-slate hover:bg-black/5 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de ToastProvider.');
  return ctx;
}
