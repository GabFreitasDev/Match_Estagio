import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookmarkPlus, ExternalLink, Loader2, MessageSquarePlus, Send } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { BadgeStatusVaga } from '../components/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarData, formatarDataHora, formatarMoeda, LABEL_CATEGORIA, LABEL_MODELO } from '../lib/format';
import type { ResumoDuvida, Vaga } from '../types/api';

export function VagaDetalhePage() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const toast = useToast();

  const [vaga, setVaga] = useState<Vaga | null>(null);
  const [resumos, setResumos] = useState<ResumoDuvida[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [candidatando, setCandidatando] = useState(false);
  const [duvidasTexto, setDuvidasTexto] = useState('');
  const [gerandoResumo, setGerandoResumo] = useState(false);

  const carregar = useCallback(async () => {
    if (!id) return;
    setCarregando(true);
    setErro(null);
    try {
      const [v, r] = await Promise.all([
        apiFetch<Vaga>(`/vagas/${id}`),
        apiFetch<ResumoDuvida[]>(`/vagas/${id}/resumos-duvidas`),
      ]);
      setVaga(v);
      setResumos(r);
    } catch (err) {
      setErro(formatarErroApi(err));
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const registrarCandidatura = async (status: 'SALVA' | 'APLICADA') => {
    if (!vaga) return;
    setCandidatando(true);
    try {
      await apiFetch('/candidaturas', {
        method: 'POST',
        body: { id_vaga: vaga.id_vaga, status },
      });
      toast.sucesso(
        status === 'APLICADA'
          ? 'Candidatura registrada na etapa "Aplicada" do Kanban.'
          : 'Vaga salva na etapa "Salva" do Kanban.'
      );
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setCandidatando(false);
    }
  };

  const gerarResumoDuvidas = async (e: FormEvent) => {
    e.preventDefault();
    if (!vaga) return;
    const lista = duvidasTexto
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);

    if (!lista.length) {
      toast.aviso('Digite pelo menos uma dúvida (uma por linha, com no mínimo 3 caracteres).');
      return;
    }

    setGerandoResumo(true);
    try {
      const novo = await apiFetch<ResumoDuvida>(`/vagas/${vaga.id_vaga}/resumos-duvidas`, {
        method: 'POST',
        body: { duvidas: lista },
      });
      setResumos((prev) => [novo, ...prev]);
      setDuvidasTexto('');
      toast.sucesso('Resumo de dúvidas gerado pela IA e salvo para resposta da empresa.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setGerandoResumo(false);
    }
  };

  if (carregando) return <LoadingState mensagem="Carregando detalhes da vaga..." />;
  if (erro || !vaga) {
    return (
      <div className="space-y-4">
        <Link to="/vagas" className="btn-ghost">
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para vagas</span>
        </Link>
        <EmptyState titulo="Vaga indisponível" descricao={erro || 'Vaga não encontrada.'} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link to="/vagas" className="btn-ghost -ml-3 mb-3">
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para vagas</span>
        </Link>

        <div className="card-flat p-6 sm:p-8">
          <div className="flex flex-col gap-4 border-b border-hairline pb-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-medium text-steel">{vaga.empresa_nome}</span>
                <BadgeStatusVaga status={vaga.status_vaga} />
                {vaga.origem === 'EXTERNA' && (
                  <span className="rounded-[6px] bg-card-tint-sky px-2 py-0.5 text-[13px] font-semibold text-link-blue-pressed">
                    Externa · {vaga.plataforma_origem}
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-[28px] font-semibold leading-tight text-ink">{vaga.titulo}</h1>
            </div>

            {usuario?.tipo === 'CANDIDATO' && vaga.status_vaga === 'ABERTA' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={candidatando}
                  onClick={() => registrarCandidatura('SALVA')}
                  className="btn-secondary"
                >
                  <BookmarkPlus className="h-4 w-4" />
                  <span>Salvar no Kanban</span>
                </button>
                <button
                  type="button"
                  disabled={candidatando}
                  onClick={() => registrarCandidatura('APLICADA')}
                  className="btn-primary"
                >
                  <Send className="h-4 w-4" />
                  <span>Candidatar-se</span>
                </button>
              </div>
            )}
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-steel">Bolsa-auxílio</dt>
              <dd className="tabular-nums mt-0.5 text-base font-semibold text-ink">
                {formatarMoeda(vaga.valor_bolsa)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel">Modelo e carga horária</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-medium text-ink">
                {vaga.modelo_trabalho ? LABEL_MODELO[vaga.modelo_trabalho] : 'Não informado'}
                {vaga.carga_horaria_semanal ? ` · ${vaga.carga_horaria_semanal}h/semana` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel">Curso e período mínimo</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-medium text-ink">
                {vaga.curso_desejado || 'Qualquer curso'}
                {vaga.periodo_minimo ? ` · ${vaga.periodo_minimo}º período+` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel">Local e prazo de inscrição</dt>
              <dd className="tabular-nums mt-0.5 text-sm font-medium text-ink">
                {vaga.cidade ? `${vaga.cidade}${vaga.uf ? `/${vaga.uf}` : ''}` : vaga.uf || 'Remoto / Nacional'}
                {` · Até ${formatarData(vaga.prazo_inscricao)}`}
              </dd>
            </div>
          </dl>

          {vaga.url_origem && (
            <p className="mt-4 text-sm">
              <a
                href={vaga.url_origem}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-link-blue hover:underline"
              >
                <span>Abrir anúncio original na {vaga.plataforma_origem || 'plataforma externa'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </p>
          )}

          {vaga.descricao && (
            <section className="mt-6 border-t border-hairline-soft pt-5">
              <h2 className="text-base font-semibold text-ink">Descrição da vaga</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal">
                {vaga.descricao}
              </p>
            </section>
          )}

          {vaga.atividades && (
            <section className="mt-5 border-t border-hairline-soft pt-5">
              <h2 className="text-base font-semibold text-ink">Atividades previstas</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-charcoal">
                {vaga.atividades}
              </p>
            </section>
          )}

          {vaga.beneficios?.length > 0 && (
            <section className="mt-5 border-t border-hairline-soft pt-5">
              <h2 className="text-base font-semibold text-ink">Benefícios</h2>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {vaga.beneficios.map((b) => (
                  <li
                    key={b}
                    className="rounded-[6px] border border-hairline bg-surface px-3 py-1 text-sm text-charcoal"
                  >
                    {b}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {vaga.habilidades?.length > 0 && (
            <section className="mt-5 border-t border-hairline-soft pt-5">
              <h2 className="mb-3 text-base font-semibold text-ink">Requisitos e pesos para o match</h2>
              <div className="overflow-x-auto rounded-[8px] border border-hairline">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hairline bg-surface text-xs font-semibold text-slate">
                    <tr>
                      <th className="px-4 py-2.5">Habilidade</th>
                      <th className="px-4 py-2.5">Categoria</th>
                      <th className="px-4 py-2.5">Nível mínimo</th>
                      <th className="px-4 py-2.5">Obrigatoriedade</th>
                      <th className="px-4 py-2.5">Peso no match</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft">
                    {vaga.habilidades.map((h) => (
                      <tr key={h.id_habilidade}>
                        <td className="px-4 py-2.5 font-medium text-ink">{h.nome}</td>
                        <td className="px-4 py-2.5 text-slate">{LABEL_CATEGORIA[h.categoria]}</td>
                        <td className="tabular-nums px-4 py-2.5 text-ink">{h.nivel_minimo} / 5</td>
                        <td className="px-4 py-2.5">
                          {h.obrigatoria ? (
                            <span className="rounded-[4px] bg-card-tint-peach px-2 py-0.5 text-xs font-semibold text-brand-orange-deep">
                              Obrigatória
                            </span>
                          ) : (
                            <span className="text-steel">Desejável</span>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 font-medium text-ink">
                          {h.peso_match} / 10
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      <section className="card-flat p-6 sm:p-8">
        <div className="mb-5">
          <h2 className="text-[20px] font-semibold text-ink">
            Resumos de Dúvidas (IA) e Respostas Oficiais
          </h2>
          <p className="mt-1 text-sm text-slate">
            Perguntas frequentes sintetizadas por IA para que a empresa responda uma única vez com clareza.
          </p>
        </div>

        {usuario && (
          <form onSubmit={gerarResumoDuvidas} className="mb-6 rounded-[8px] border border-hairline bg-surface p-4">
            <label htmlFor="duvidas-input" className="mb-1.5 block text-sm font-medium text-charcoal">
              Enviar dúvidas para gerar novo resumo com IA (uma dúvida por linha)
            </label>
            <textarea
              id="duvidas-input"
              rows={3}
              value={duvidasTexto}
              onChange={(e) => setDuvidasTexto(e.target.value)}
              placeholder={'Quantos dias presenciais por semana?\nHá flexibilidade de horário em semana de provas?'}
              className="field-textarea"
            />
            <div className="mt-3 flex justify-end">
              <button type="submit" disabled={gerandoResumo} className="btn-primary">
                {gerandoResumo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MessageSquarePlus className="h-4 w-4" />
                )}
                <span>{gerandoResumo ? 'Resumindo com IA...' : 'Gerar resumo com IA'}</span>
              </button>
            </div>
          </form>
        )}

        {resumos.length === 0 ? (
          <p className="text-sm text-slate">
            Ainda não existem resumos de dúvidas registrados para esta vaga.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {resumos.map((r) => (
              <article key={r.id_resumo} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink">{r.tema_principal}</h3>
                  <span className="tabular-nums text-xs text-steel">
                    {r.qtd_duvidas} {r.qtd_duvidas === 1 ? 'dúvida agrupada' : 'dúvidas agrupadas'} ·{' '}
                    {r.modelo_ia} · {formatarDataHora(r.gerado_em)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-charcoal">{r.texto_resumo}</p>

                {r.resposta_oficial ? (
                  <div className="mt-3 rounded-[8px] border border-semantic-success/30 bg-card-tint-mint px-4 py-3">
                    <p className="text-xs font-semibold text-brand-green">
                      Resposta oficial · {r.empresa_resposta_nome || vaga.empresa_nome} ·{' '}
                      {formatarDataHora(r.respondido_em)}
                    </p>
                    <p className="mt-1 text-sm text-ink">{r.resposta_oficial}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs font-medium text-brand-orange-deep">
                    Aguardando resposta oficial da empresa.
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
