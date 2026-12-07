import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BookmarkPlus, Check, ExternalLink, Search, SlidersHorizontal } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { BadgeMatch } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarData, formatarMoeda, LABEL_KANBAN, LABEL_MODELO } from '../lib/format';
import type {
  Habilidade,
  Vaga,
  VagaRecomendada,
  VagasListResponse,
  VagasRecomendadasResponse,
} from '../types/api';

type AbaVagas = 'TODAS' | 'RECOMENDADAS';

export function VagasPage() {
  const { usuario } = useAuth();
  const toast = useToast();
  const ehCandidato = usuario?.tipo === 'CANDIDATO';

  const [aba, setAba] = useState<AbaVagas>('TODAS');
  const [habilidadesCatalogo, setHabilidadesCatalogo] = useState<Habilidade[]>([]);

  // Filtros
  const [q, setQ] = useState('');
  const [modelo, setModelo] = useState('');
  const [curso, setCurso] = useState('');
  const [uf, setUf] = useState('');
  const [cidade, setCidade] = useState('');
  const [bolsaMin, setBolsaMin] = useState('');
  const [habilidadeId, setHabilidadeId] = useState('');
  const [minMatch, setMinMatch] = useState('');
  const [ocultarCandidatadas, setOcultarCandidatadas] = useState(false);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [vagas, setVagas] = useState<(Vaga | VagaRecomendada)[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvandoId, setSalvandoId] = useState<number | null>(null);
  const [salvasLocal, setSalvasLocal] = useState<Record<number, boolean>>({});

  useEffect(() => {
    apiFetch<Habilidade[]>('/habilidades')
      .then(setHabilidadesCatalogo)
      .catch(() => {});
  }, []);

  const carregarVagas = useCallback(
    async (paginaAtual: number) => {
      if (aba === 'RECOMENDADAS' && !ehCandidato) {
        setVagas([]);
        setTotal(0);
        setCarregando(false);
        return;
      }

      setCarregando(true);
      setErro(null);
      try {
        const params = new URLSearchParams();
        params.set('page', String(paginaAtual));
        params.set('limit', '12');
        if (modelo) params.set('modelo_trabalho', modelo);
        if (curso.trim()) params.set('curso', curso.trim());
        if (uf.trim()) params.set('uf', uf.trim().toUpperCase());
        if (cidade.trim()) params.set('cidade', cidade.trim());
        if (bolsaMin.trim()) params.set('bolsa_min', bolsaMin.trim());

        if (aba === 'TODAS') {
          if (q.trim()) params.set('q', q.trim());
          if (habilidadeId) params.set('habilidades', habilidadeId);
          const resp = await apiFetch<VagasListResponse>(`/vagas?${params.toString()}`);
          setVagas(resp.vagas);
          setTotal(resp.total);
        } else {
          if (minMatch.trim()) params.set('min_match', minMatch.trim());
          if (ocultarCandidatadas) params.set('ocultar_candidatadas', 'true');
          const resp = await apiFetch<VagasRecomendadasResponse>(
            `/vagas/recomendadas?${params.toString()}`
          );
          setVagas(resp.vagas);
          setTotal(resp.total);
        }
      } catch (err) {
        const msg = formatarErroApi(err);
        setErro(msg);
        toast.erro(msg);
      } finally {
        setCarregando(false);
      }
    },
    [aba, ehCandidato, modelo, curso, uf, cidade, bolsaMin, q, habilidadeId, minMatch, ocultarCandidatadas, toast]
  );

  useEffect(() => {
    void carregarVagas(page);
  }, [carregarVagas, page]);

  const aplicarFiltros = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    void carregarVagas(1);
  };

  const limparFiltros = () => {
    setQ('');
    setModelo('');
    setCurso('');
    setUf('');
    setCidade('');
    setBolsaMin('');
    setHabilidadeId('');
    setMinMatch('');
    setOcultarCandidatadas(false);
    setPage(1);
  };

  const salvarNoKanban = async (idVaga: number) => {
    setSalvandoId(idVaga);
    try {
      await apiFetch('/candidaturas', {
        method: 'POST',
        body: { id_vaga: idVaga, status: 'SALVA' },
      });
      setSalvasLocal((prev) => ({ ...prev, [idVaga]: true }));
      toast.sucesso('Vaga salva na coluna "Salva" do seu Kanban.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setSalvandoId(null);
    }
  };

  const totalPaginas = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
            Vagas de Estágio
          </h1>
          <p className="mt-1 text-sm text-slate">
            Explore oportunidades abertas dentro do prazo ou confira recomendações ranqueadas pelo seu perfil.
          </p>
        </div>

        <div className="flex items-center gap-2 border-b border-hairline sm:border-b-0">
          <button
            type="button"
            onClick={() => {
              setAba('TODAS');
              setPage(1);
            }}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              aba === 'TODAS'
                ? 'border-ink-deep bg-ink-deep text-on-dark'
                : 'border-hairline bg-transparent text-steel hover:text-ink'
            }`}
          >
            Todas as vagas
          </button>
          <button
            type="button"
            onClick={() => {
              setAba('RECOMENDADAS');
              setPage(1);
            }}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
              aba === 'RECOMENDADAS'
                ? 'border-ink-deep bg-ink-deep text-on-dark'
                : 'border-hairline bg-transparent text-steel hover:text-ink'
            }`}
          >
            Recomendadas (% match)
          </button>
        </div>
      </div>

      {aba === 'RECOMENDADAS' && !ehCandidato ? (
        <EmptyState
          titulo="Entre como candidato para ver suas recomendações"
          descricao="O motor de match compara suas habilidades, curso, período e localização com todas as vagas abertas."
          acao={
            <Link to="/entrar" className="btn-primary">
              Entrar como candidato
            </Link>
          }
        />
      ) : (
        <>
          <form
            onSubmit={aplicarFiltros}
            className="rounded-[12px] border border-hairline bg-surface p-4 sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-charcoal">
                <SlidersHorizontal className="h-4 w-4 text-steel" />
                Filtros de busca
              </span>
              <button type="button" onClick={limparFiltros} className="text-sm font-medium text-link-blue hover:underline">
                Limpar filtros
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {aba === 'TODAS' ? (
                <div>
                  <label htmlFor="filtro-q" className="mb-1 block text-xs font-medium text-slate">
                    Palavra-chave
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-steel" />
                    <input
                      id="filtro-q"
                      type="text"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Título ou descrição"
                      className="field-input !pl-9"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="filtro-match" className="mb-1 block text-xs font-medium text-slate">
                    Match mínimo (%)
                  </label>
                  <input
                    id="filtro-match"
                    type="number"
                    min={0}
                    max={100}
                    value={minMatch}
                    onChange={(e) => setMinMatch(e.target.value)}
                    placeholder="Ex.: 60"
                    className="field-input tabular-nums"
                  />
                </div>
              )}

              <div>
                <label htmlFor="filtro-curso" className="mb-1 block text-xs font-medium text-slate">
                  Curso desejado
                </label>
                <input
                  id="filtro-curso"
                  type="text"
                  value={curso}
                  onChange={(e) => setCurso(e.target.value)}
                  placeholder="Ex.: Computação"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="filtro-modelo" className="mb-1 block text-xs font-medium text-slate">
                  Modelo de trabalho
                </label>
                <select
                  id="filtro-modelo"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  className="field-input"
                >
                  <option value="">Todos os modelos</option>
                  <option value="PRESENCIAL">Presencial</option>
                  <option value="HIBRIDO">Híbrido</option>
                  <option value="REMOTO">Remoto</option>
                </select>
              </div>

              <div>
                <label htmlFor="filtro-bolsa" className="mb-1 block text-xs font-medium text-slate">
                  Bolsa mínima (R$)
                </label>
                <input
                  id="filtro-bolsa"
                  type="number"
                  min={0}
                  step="50"
                  value={bolsaMin}
                  onChange={(e) => setBolsaMin(e.target.value)}
                  placeholder="Ex.: 1200"
                  className="field-input tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="filtro-cidade" className="mb-1 block text-xs font-medium text-slate">
                  Cidade
                </label>
                <input
                  id="filtro-cidade"
                  type="text"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  placeholder="Ex.: Recife"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="filtro-uf" className="mb-1 block text-xs font-medium text-slate">
                  UF
                </label>
                <input
                  id="filtro-uf"
                  type="text"
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                  placeholder="PE"
                  className="field-input uppercase"
                />
              </div>

              {aba === 'TODAS' ? (
                <div>
                  <label htmlFor="filtro-hab" className="mb-1 block text-xs font-medium text-slate">
                    Habilidade exigida
                  </label>
                  <select
                    id="filtro-hab"
                    value={habilidadeId}
                    onChange={(e) => setHabilidadeId(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Qualquer habilidade</option>
                    {habilidadesCatalogo.map((h) => (
                      <option key={h.id_habilidade} value={h.id_habilidade}>
                        {h.nome}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex items-end pb-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-charcoal">
                    <input
                      type="checkbox"
                      checked={ocultarCandidatadas}
                      onChange={(e) => setOcultarCandidatadas(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Ocultar vagas já no Kanban</span>
                  </label>
                </div>
              )}

              <div className="flex items-end">
                <button type="submit" className="btn-primary w-full">
                  Aplicar filtros
                </button>
              </div>
            </div>
          </form>

          <div className="flex items-center justify-between text-sm text-slate">
            <span className="tabular-nums">
              {total} {total === 1 ? 'vaga encontrada' : 'vagas encontradas'}
            </span>
            {totalPaginas > 1 && (
              <span className="tabular-nums">
                Página {page} de {totalPaginas}
              </span>
            )}
          </div>

          {carregando ? (
            <LoadingState mensagem="Carregando vagas..." />
          ) : erro ? (
            <EmptyState titulo="Erro ao carregar vagas" descricao={erro} />
          ) : vagas.length === 0 ? (
            <EmptyState
              titulo="Nenhuma vaga encontrada"
              descricao="Tente ajustar os filtros aplicados para visualizar outras oportunidades."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {vagas.map((v) => {
                const rec = v as VagaRecomendada;
                const temMatch = typeof rec.taxa_match === 'number';
                const jaNoKanban = Boolean(rec.ja_candidatado || salvasLocal[v.id_vaga]);

                return (
                  <article key={v.id_vaga} className="card-flat flex flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-steel">
                            {v.empresa_nome}
                            {v.origem === 'EXTERNA' && v.plataforma_origem
                              ? ` · Externa (${v.plataforma_origem})`
                              : ''}
                          </p>
                          <h2 className="mt-1 text-base font-semibold leading-snug text-ink">
                            <Link to={`/vagas/${v.id_vaga}`} className="hover:text-primary">
                              {v.titulo}
                            </Link>
                          </h2>
                        </div>
                        {temMatch && <BadgeMatch taxa={rec.taxa_match} />}
                      </div>

                      {v.descricao && (
                        <p className="mt-2.5 line-clamp-2 text-sm text-slate">{v.descricao}</p>
                      )}

                      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-hairline-soft pt-3 text-xs">
                        <div>
                          <dt className="text-steel">Bolsa</dt>
                          <dd className="tabular-nums font-semibold text-ink">
                            {formatarMoeda(v.valor_bolsa)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-steel">Modelo</dt>
                          <dd className="font-medium text-ink">
                            {v.modelo_trabalho ? LABEL_MODELO[v.modelo_trabalho] : 'Não informado'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-steel">Local</dt>
                          <dd className="truncate font-medium text-ink">
                            {v.cidade ? `${v.cidade}${v.uf ? `/${v.uf}` : ''}` : v.uf || 'Não informado'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-steel">Prazo</dt>
                          <dd className="tabular-nums font-medium text-ink">
                            {formatarData(v.prazo_inscricao)}
                          </dd>
                        </div>
                      </dl>

                      {v.habilidades?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {v.habilidades.slice(0, 4).map((h) => (
                            <span
                              key={h.id_habilidade}
                              className="rounded-[4px] bg-surface px-2 py-0.5 text-xs font-medium text-charcoal"
                            >
                              {h.nome}
                            </span>
                          ))}
                          {v.habilidades.length > 4 && (
                            <span className="tabular-nums px-1 py-0.5 text-xs text-steel">
                              +{v.habilidades.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-hairline-soft pt-4">
                      <Link to={`/vagas/${v.id_vaga}`} className="btn-secondary flex-1 !min-h-[38px]">
                        <span>Ver detalhes</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      {ehCandidato && (
                        <button
                          type="button"
                          disabled={jaNoKanban || salvandoId === v.id_vaga}
                          onClick={() => salvarNoKanban(v.id_vaga)}
                          className={`btn-primary !min-h-[38px] !px-3 ${
                            jaNoKanban ? '!bg-card-tint-mint !text-brand-green' : ''
                          }`}
                          title={
                            rec.status_candidatura
                              ? `No Kanban (${LABEL_KANBAN[rec.status_candidatura]})`
                              : 'Salvar no Kanban'
                          }
                        >
                          {jaNoKanban ? (
                            <>
                              <Check className="h-4 w-4" />
                              <span>{rec.status_candidatura ? LABEL_KANBAN[rec.status_candidatura] : 'Salva'}</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-4 w-4" />
                              <span>{salvandoId === v.id_vaga ? 'Salvando...' : 'Salvar'}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {totalPaginas > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary !min-h-[38px]"
              >
                Anterior
              </button>
              <span className="tabular-nums text-sm text-slate">
                {page} / {totalPaginas}
              </span>
              <button
                type="button"
                disabled={page >= totalPaginas}
                onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                className="btn-secondary !min-h-[38px]"
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
