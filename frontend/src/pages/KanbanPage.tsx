import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, Info, Trash2 } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { BadgeMatch } from '../components/StatusBadge';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import {
  ETAPAS_KANBAN,
  formatarDataHora,
  formatarMoeda,
  LABEL_KANBAN,
  podeAvancarKanban,
  proximaEtapaKanban,
} from '../lib/format';
import type { Candidatura, KanbanResponse, StatusKanban } from '../types/api';

export function KanbanPage() {
  const toast = useToast();
  const [dados, setDados] = useState<KanbanResponse | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [movendoId, setMovendoId] = useState<number | null>(null);
  const [arrastando, setArrastando] = useState<Candidatura | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const resp = await apiFetch<KanbanResponse>('/candidaturas/kanban');
      setDados(resp);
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

  const moverCartao = async (
    item: Candidatura,
    destinoStatus?: StatusKanban,
    novaPosicao?: number
  ) => {
    if (destinoStatus && destinoStatus !== item.status) {
      if (!podeAvancarKanban(item.status, destinoStatus)) {
        const prox = proximaEtapaKanban(item.status);
        toast.aviso(
          prox
            ? `Regra RN5: de "${LABEL_KANBAN[item.status]}" só é permitido avançar para "${LABEL_KANBAN[prox]}". Não é possível voltar ou pular etapas.`
            : `Regra RN5: candidaturas em "${LABEL_KANBAN.FINALIZADA}" já estão na etapa final.`
        );
        return;
      }
    }

    setMovendoId(item.id_candidatura);
    try {
      await apiFetch(`/candidaturas/${item.id_candidatura}/mover`, {
        method: 'PATCH',
        body: {
          ...(destinoStatus ? { status: destinoStatus } : {}),
          ...(novaPosicao !== undefined ? { posicao_kanban: novaPosicao } : {}),
        },
      });
      await carregar();
      if (destinoStatus && destinoStatus !== item.status) {
        toast.sucesso(`Candidatura avançada para "${LABEL_KANBAN[destinoStatus]}".`);
      }
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setMovendoId(null);
    }
  };

  const reordenarNaColuna = async (
    coluna: Candidatura[],
    index: number,
    direcao: -1 | 1
  ) => {
    const alvoIndex = index + direcao;
    if (alvoIndex < 0 || alvoIndex >= coluna.length) return;
    const item = coluna[index];
    const vizinho = coluna[alvoIndex];
    const novaPos =
      vizinho.posicao_kanban === item.posicao_kanban
        ? Math.max(0, item.posicao_kanban + direcao)
        : vizinho.posicao_kanban;
    await moverCartao(item, undefined, novaPos);
  };

  const removerCandidatura = async (item: Candidatura) => {
    setMovendoId(item.id_candidatura);
    try {
      await apiFetch(`/candidaturas/${item.id_candidatura}`, { method: 'DELETE' });
      toast.sucesso('Candidatura removida do Kanban.');
      await carregar();
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setMovendoId(null);
    }
  };

  if (carregando) return <LoadingState mensagem="Montando painel Kanban..." />;
  if (erro || !dados) {
    return <EmptyState titulo="Não foi possível carregar o Kanban" descricao={erro || 'Tente novamente.'} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
            Kanban de Candidaturas
          </h1>
          <p className="mt-1 text-sm text-slate">
            Acompanhe o avanço dos seus processos seletivos em 5 etapas sequenciais.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="tabular-nums text-sm font-medium text-charcoal">
            Total: {dados.resumo.total}
          </span>
          <Link to="/vagas" className="btn-secondary !min-h-[38px]">
            Explorar vagas
          </Link>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-[8px] border border-hairline bg-surface px-4 py-3 text-sm text-charcoal">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          <strong>Regra RN5:</strong> a candidatura só avança para a etapa imediatamente seguinte (
          {ETAPAS_KANBAN.map((e) => LABEL_KANBAN[e]).join(' → ')}). Pular ou retroceder etapas é bloqueado.
        </p>
      </div>

      {dados.resumo.total === 0 ? (
        <EmptyState
          titulo="Seu Kanban está vazio"
          descricao="Salve ou candidate-se a uma vaga no catálogo para começar a organizar seus processos."
          acao={
            <Link to="/vagas" className="btn-primary">
              Ver vagas abertas
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {ETAPAS_KANBAN.map((etapa) => {
            const lista = dados.colunas[etapa] || [];
            return (
              <section
                key={etapa}
                aria-label={`Coluna ${LABEL_KANBAN[etapa]}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (arrastando) {
                    void moverCartao(arrastando, etapa);
                    setArrastando(null);
                  }
                }}
                className="flex min-h-[320px] flex-col rounded-[12px] border border-hairline bg-surface p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-ink">{LABEL_KANBAN[etapa]}</h2>
                  <span className="tabular-nums rounded-full border border-hairline bg-canvas px-2 py-0.5 text-xs font-semibold text-charcoal">
                    {lista.length}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {lista.length === 0 ? (
                    <p className="rounded-[8px] border border-dashed border-hairline-strong px-3 py-6 text-center text-xs text-steel">
                      Nenhuma vaga nesta etapa
                    </p>
                  ) : (
                    lista.map((item, idx) => {
                      const proxima = proximaEtapaKanban(item.status);
                      const ocupado = movendoId === item.id_candidatura;

                      return (
                        <article
                          key={item.id_candidatura}
                          draggable={!ocupado}
                          onDragStart={() => setArrastando(item)}
                          onDragEnd={() => setArrastando(null)}
                          className="rounded-[10px] border border-hairline bg-canvas p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-steel">{item.empresa_nome}</p>
                            <BadgeMatch taxa={item.taxa_match} />
                          </div>

                          <h3 className="mt-1 text-sm font-semibold leading-snug text-ink">
                            <Link to={`/vagas/${item.id_vaga}`} className="hover:text-primary">
                              {item.vaga_titulo}
                            </Link>
                          </h3>

                          <p className="tabular-nums mt-2 text-xs text-slate">
                            {formatarMoeda(item.valor_bolsa)} · Atualizado em{' '}
                            {formatarDataHora(item.data_atualizacao)}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-hairline-soft pt-2.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={ocupado || idx === 0}
                                onClick={() => reordenarNaColuna(lista, idx, -1)}
                                aria-label={`Mover ${item.vaga_titulo} para cima`}
                                className="rounded p-1 text-steel hover:bg-surface disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={ocupado || idx === lista.length - 1}
                                onClick={() => reordenarNaColuna(lista, idx, 1)}
                                aria-label={`Mover ${item.vaga_titulo} para baixo`}
                                className="rounded p-1 text-steel hover:bg-surface disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() => removerCandidatura(item)}
                                aria-label={`Remover candidatura de ${item.vaga_titulo}`}
                                className="rounded p-1 text-steel hover:bg-card-tint-rose hover:text-semantic-error disabled:opacity-35"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {proxima && (
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() => moverCartao(item, proxima)}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-primary px-2.5 py-1 text-xs font-medium text-on-primary hover:bg-primary-pressed disabled:bg-hairline disabled:text-muted"
                              >
                                <span>Avançar: {LABEL_KANBAN[proxima]}</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
