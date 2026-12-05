import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarDataHora } from '../lib/format';
import type { ResumoDuvida } from '../types/api';

type AbaDuvidas = 'PENDENTES' | 'RESPONDIDAS' | 'TODAS';

export function EmpresaDuvidasPage() {
  const toast = useToast();
  const [resumos, setResumos] = useState<ResumoDuvida[]>([]);
  const [aba, setAba] = useState<AbaDuvidas>('PENDENTES');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [respostas, setRespostas] = useState<Record<number, string>>({});
  const [enviandoId, setEnviandoId] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await apiFetch<ResumoDuvida[]>('/resumos-duvidas/minhas');
      setResumos(lista);
    } catch (err) {
      const msg = formatarErroApi(err);
      setErro(msg);
      toast.erro(msg);
    } finally {
      setCarregando(false);
    }
  }, [toast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const responder = async (e: FormEvent, idResumo: number) => {
    e.preventDefault();
    const texto = (respostas[idResumo] || '').trim();
    if (texto.length < 3) {
      toast.aviso('Digite uma resposta oficial com pelo menos 3 caracteres.');
      return;
    }

    setEnviandoId(idResumo);
    try {
      const atualizado = await apiFetch<ResumoDuvida>(`/resumos-duvidas/${idResumo}/responder`, {
        method: 'PATCH',
        body: { resposta_oficial: texto },
      });
      setResumos((prev) =>
        prev.map((r) =>
          r.id_resumo === idResumo
            ? {
                ...r,
                resposta_oficial: atualizado.resposta_oficial,
                respondido_em: atualizado.respondido_em,
                id_empresa_resposta: atualizado.id_empresa_resposta,
              }
            : r
        )
      );
      toast.sucesso('Resposta oficial publicada.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setEnviandoId(null);
    }
  };

  const filtrados = resumos.filter((r) => {
    if (aba === 'PENDENTES') return !r.resposta_oficial;
    if (aba === 'RESPONDIDAS') return Boolean(r.resposta_oficial);
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Central de Dúvidas (Resumos por IA)
        </h1>
        <p className="mt-1 text-sm text-slate">
          Responda uma única vez às dúvidas sintetizadas pela IA para cada vaga da sua empresa (RN3).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['PENDENTES', 'Pendentes'],
            ['RESPONDIDAS', 'Respondidas'],
            ['TODAS', 'Todas'],
          ] as const
        ).map(([valor, label]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setAba(valor)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              aba === valor
                ? 'border-ink-deep bg-ink-deep text-on-dark'
                : 'border-hairline text-steel hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {carregando ? (
        <LoadingState mensagem="Carregando resumos de dúvidas..." />
      ) : erro ? (
        <EmptyState titulo="Erro ao carregar central de dúvidas" descricao={erro} />
      ) : filtrados.length === 0 ? (
        <EmptyState
          titulo="Nenhum resumo neste filtro"
          descricao="Quando candidatos enviarem dúvidas sobre suas vagas, os resumos aparecerão aqui."
        />
      ) : (
        <div className="space-y-4">
          {filtrados.map((r) => (
            <article key={r.id_resumo} className="card-flat p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-steel">
                    Vaga:{' '}
                    <Link to={`/vagas/${r.id_vaga}`} className="text-link-blue hover:underline">
                      {r.vaga_titulo || `#${r.id_vaga}`}
                    </Link>
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-ink">{r.tema_principal}</h2>
                </div>
                <span className="tabular-nums text-xs text-steel">
                  {r.qtd_duvidas} {r.qtd_duvidas === 1 ? 'dúvida' : 'dúvidas'} · {r.modelo_ia} ·{' '}
                  {formatarDataHora(r.gerado_em)}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-charcoal">{r.texto_resumo}</p>

              {r.resposta_oficial ? (
                <div className="mt-4 rounded-[8px] border border-semantic-success/30 bg-card-tint-mint px-4 py-3">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Respondida em {formatarDataHora(r.respondido_em)}</span>
                  </p>
                  <p className="mt-1 text-sm text-ink">{r.resposta_oficial}</p>
                </div>
              ) : (
                <form onSubmit={(e) => responder(e, r.id_resumo)} className="mt-4 border-t border-hairline-soft pt-4">
                  <label
                    htmlFor={`resp-${r.id_resumo}`}
                    className="mb-1.5 block text-sm font-medium text-charcoal"
                  >
                    Resposta oficial da empresa
                  </label>
                  <textarea
                    id={`resp-${r.id_resumo}`}
                    rows={3}
                    value={respostas[r.id_resumo] || ''}
                    onChange={(e) =>
                      setRespostas((prev) => ({ ...prev, [r.id_resumo]: e.target.value }))
                    }
                    placeholder="Escreva a resposta oficial que ficará visível na página da vaga..."
                    className="field-textarea"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={enviandoId === r.id_resumo}
                      className="btn-primary"
                    >
                      {enviandoId === r.id_resumo ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>Publicar resposta oficial</span>
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
