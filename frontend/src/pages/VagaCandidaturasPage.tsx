import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { BadgeMatch, BadgeStatusKanban } from '../components/StatusBadge';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { ETAPAS_KANBAN, formatarDataHora, LABEL_KANBAN } from '../lib/format';
import type { StatusKanban, VagaCandidaturasResponse } from '../types/api';

export function VagaCandidaturasPage() {
  const { id } = useParams();
  const toast = useToast();

  const [dados, setDados] = useState<VagaCandidaturasResponse | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<StatusKanban | 'TODOS'>('TODOS');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!id) return;
    setCarregando(true);
    setErro(null);
    try {
      const qs = filtroStatus === 'TODOS' ? '' : `?status=${filtroStatus}`;
      const resp = await apiFetch<VagaCandidaturasResponse>(`/vagas/${id}/candidaturas${qs}`);
      setDados(resp);
    } catch (err) {
      const msg = formatarErroApi(err);
      setErro(msg);
      toast.erro(msg);
    } finally {
      setCarregando(false);
    }
  }, [id, filtroStatus, toast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/empresa/vagas" className="btn-ghost -ml-3 mb-2">
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para minhas vagas</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
              Candidatos ranqueados por match
            </h1>
            {dados && (
              <p className="mt-1 text-sm text-slate">
                Vaga: <strong>{dados.titulo}</strong> ·{' '}
                <span className="tabular-nums">{dados.total}</span> candidaturas
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFiltroStatus('TODOS')}
          className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
            filtroStatus === 'TODOS'
              ? 'border-ink-deep bg-ink-deep text-on-dark'
              : 'border-hairline text-steel hover:text-ink'
          }`}
        >
          Todas as etapas
        </button>
        {ETAPAS_KANBAN.map((et) => (
          <button
            key={et}
            type="button"
            onClick={() => setFiltroStatus(et)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              filtroStatus === et
                ? 'border-ink-deep bg-ink-deep text-on-dark'
                : 'border-hairline text-steel hover:text-ink'
            }`}
          >
            {LABEL_KANBAN[et]}
          </button>
        ))}
      </div>

      {carregando ? (
        <LoadingState mensagem="Carregando candidatos..." />
      ) : erro || !dados ? (
        <EmptyState titulo="Erro ao carregar candidaturas" descricao={erro || 'Tente novamente.'} />
      ) : dados.candidaturas.length === 0 ? (
        <EmptyState
          titulo="Nenhum candidato nesta etapa"
          descricao="Ainda não há candidaturas registradas com este filtro."
        />
      ) : (
        <div className="space-y-3">
          {dados.candidaturas.map((item) => (
            <article key={item.id_candidatura} className="card-flat p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-semibold text-ink">{item.candidato.nome}</h2>
                    <BadgeStatusKanban status={item.status} />
                    <BadgeMatch taxa={item.taxa_match} />
                  </div>
                  <p className="mt-1 text-sm text-charcoal">
                    {item.candidato.curso}
                    {item.candidato.instituicao ? ` · ${item.candidato.instituicao}` : ''}
                    {item.candidato.periodo_atual ? ` · ${item.candidato.periodo_atual}º período` : ''}
                    {item.candidato.cidade
                      ? ` · ${item.candidato.cidade}${item.candidato.uf ? `/${item.candidato.uf}` : ''}`
                      : ''}
                  </p>
                  <p className="tabular-nums mt-1 text-xs text-steel">
                    {item.candidato.email} · Candidatura em {formatarDataHora(item.data_candidatura)}
                  </p>
                </div>

                {item.candidato.link_perfil && (
                  <a
                    href={item.candidato.link_perfil}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !min-h-[36px] shrink-0"
                  >
                    <span>Ver perfil</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {item.habilidades_candidato?.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-hairline-soft pt-3">
                  {item.habilidades_candidato.map((h) => (
                    <span
                      key={h.id_habilidade}
                      className="tabular-nums rounded-[4px] bg-surface px-2.5 py-1 text-xs font-medium text-charcoal"
                    >
                      {h.nome} · Nível {h.nivel}/5
                    </span>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
