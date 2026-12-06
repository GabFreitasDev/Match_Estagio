import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { LABEL_CATEGORIA } from '../lib/format';
import type { Candidato, CandidatoHabilidade, Habilidade } from '../types/api';

export function PerfilPage() {
  const { logout, recarregarUsuario } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [catalogo, setCatalogo] = useState<Habilidade[]>([]);
  const [habilidades, setHabilidades] = useState<CandidatoHabilidade[]>([]);

  // Campos perfil
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [curso, setCurso] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [periodoAtual, setPeriodoAtual] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [linkPerfil, setLinkPerfil] = useState('');
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  // Adicionar habilidade
  const [novaHabId, setNovaHabId] = useState('');
  const [novoNivel, setNovoNivel] = useState('3');
  const [novosAnos, setNovosAnos] = useState('0.5');
  const [adicionandoHab, setAdicionandoHab] = useState(false);

  // Edição inline de habilidade
  const [editHabId, setEditHabId] = useState<number | null>(null);
  const [editNivel, setEditNivel] = useState('3');
  const [editAnos, setEditAnos] = useState('0');
  const [ocupadoHabId, setOcupadoHabId] = useState<number | null>(null);

  // Exclusão LGPD
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [excluindoConta, setExcluindoConta] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [cand, habs] = await Promise.all([
        apiFetch<Candidato>('/candidatos/me'),
        apiFetch<Habilidade[]>('/habilidades'),
      ]);
      setNome(cand.nome);
      setEmail(cand.email);
      setCurso(cand.curso);
      setInstituicao(cand.instituicao || '');
      setPeriodoAtual(cand.periodo_atual ? String(cand.periodo_atual) : '');
      setCidade(cand.cidade || '');
      setUf(cand.uf || '');
      setLinkPerfil(cand.link_perfil || '');
      setHabilidades(cand.habilidades || []);
      setCatalogo(habs);
    } catch (err) {
      setErro(formatarErroApi(err));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvarPerfil = async (e: FormEvent) => {
    e.preventDefault();
    setSalvandoPerfil(true);
    try {
      await apiFetch('/candidatos/me', {
        method: 'PUT',
        body: {
          nome: nome.trim(),
          email: email.trim(),
          curso: curso.trim(),
          instituicao: instituicao.trim() || null,
          periodo_atual: periodoAtual.trim() ? Number(periodoAtual) : null,
          cidade: cidade.trim() || null,
          uf: uf.trim() ? uf.trim().toUpperCase() : null,
          link_perfil: linkPerfil.trim() || null,
        },
      });
      await recarregarUsuario();
      toast.sucesso('Perfil atualizado com sucesso.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setSalvandoPerfil(false);
    }
  };

  const adicionarHabilidade = async (e: FormEvent) => {
    e.preventDefault();
    if (!novaHabId) {
      toast.aviso('Selecione uma habilidade.');
      return;
    }
    setAdicionandoHab(true);
    try {
      const criada = await apiFetch<CandidatoHabilidade>('/candidatos/me/habilidades', {
        method: 'POST',
        body: {
          id_habilidade: Number(novaHabId),
          nivel: Number(novoNivel),
          anos_experiencia: Number(novosAnos || 0),
        },
      });
      setHabilidades((prev) =>
        [...prev, criada].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      );
      setNovaHabId('');
      toast.sucesso(`Habilidade "${criada.nome}" adicionada.`);
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setAdicionandoHab(false);
    }
  };

  const salvarEdicaoHabilidade = async (idHab: number) => {
    setOcupadoHabId(idHab);
    try {
      const atualizada = await apiFetch<CandidatoHabilidade>(`/candidatos/me/habilidades/${idHab}`, {
        method: 'PUT',
        body: {
          nivel: Number(editNivel),
          anos_experiencia: Number(editAnos || 0),
        },
      });
      setHabilidades((prev) =>
        prev.map((h) => (h.id_habilidade === idHab ? atualizada : h))
      );
      setEditHabId(null);
      toast.sucesso('Habilidade atualizada.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setOcupadoHabId(null);
    }
  };

  const removerHabilidade = async (idHab: number) => {
    setOcupadoHabId(idHab);
    try {
      await apiFetch(`/candidatos/me/habilidades/${idHab}`, { method: 'DELETE' });
      setHabilidades((prev) => prev.filter((h) => h.id_habilidade !== idHab));
      toast.sucesso('Habilidade removida do perfil.');
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setOcupadoHabId(null);
    }
  };

  const excluirConta = async () => {
    setExcluindoConta(true);
    try {
      await apiFetch('/candidatos/me', { method: 'DELETE' });
      logout();
      toast.sucesso('Sua conta foi excluída conforme a LGPD.');
      navigate('/vagas', { replace: true });
    } catch (err) {
      toast.erro(formatarErroApi(err));
      setExcluindoConta(false);
    }
  };

  if (carregando) return <LoadingState mensagem="Carregando seu perfil..." />;
  if (erro) return <EmptyState titulo="Erro ao carregar perfil" descricao={erro} />;

  const idsCadastrados = new Set(habilidades.map((h) => h.id_habilidade));
  const disponiveis = catalogo.filter((h) => !idsCadastrados.has(h.id_habilidade));

  return (
    <div className="mx-auto max-w-[920px] space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Meu Perfil e Habilidades
        </h1>
        <p className="mt-1 text-sm text-slate">
          Mantenha seu curso, período e habilidades atualizados para melhorar sua taxa de match nas recomendações.
        </p>
      </div>

      <form onSubmit={salvarPerfil} className="card-flat space-y-4 p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-ink">Dados cadastrais</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="perf-nome" className="mb-1.5 block text-sm font-medium text-charcoal">
              Nome completo *
            </label>
            <input
              id="perf-nome"
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="perf-email" className="mb-1.5 block text-sm font-medium text-charcoal">
              E-mail *
            </label>
            <input
              id="perf-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="perf-curso" className="mb-1.5 block text-sm font-medium text-charcoal">
              Curso *
            </label>
            <input
              id="perf-curso"
              type="text"
              required
              value={curso}
              onChange={(e) => setCurso(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="perf-inst" className="mb-1.5 block text-sm font-medium text-charcoal">
              Instituição
            </label>
            <input
              id="perf-inst"
              type="text"
              value={instituicao}
              onChange={(e) => setInstituicao(e.target.value)}
              className="field-input"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="perf-periodo" className="mb-1.5 block text-sm font-medium text-charcoal">
              Período atual
            </label>
            <input
              id="perf-periodo"
              type="number"
              min={1}
              value={periodoAtual}
              onChange={(e) => setPeriodoAtual(e.target.value)}
              className="field-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="perf-cidade" className="mb-1.5 block text-sm font-medium text-charcoal">
              Cidade
            </label>
            <input
              id="perf-cidade"
              type="text"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="perf-uf" className="mb-1.5 block text-sm font-medium text-charcoal">
              UF
            </label>
            <input
              id="perf-uf"
              type="text"
              maxLength={2}
              value={uf}
              onChange={(e) => setUf(e.target.value.toUpperCase())}
              className="field-input uppercase"
            />
          </div>
        </div>

        <div>
          <label htmlFor="perf-link" className="mb-1.5 block text-sm font-medium text-charcoal">
            Link de portfólio / LinkedIn / GitHub
          </label>
          <input
            id="perf-link"
            type="url"
            value={linkPerfil}
            onChange={(e) => setLinkPerfil(e.target.value)}
            className="field-input"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={salvandoPerfil} className="btn-primary">
            {salvandoPerfil ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{salvandoPerfil ? 'Salvando...' : 'Salvar alterações'}</span>
          </button>
        </div>
      </form>

      <section className="card-flat p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-ink">Minhas habilidades</h2>
        <p className="mt-1 text-sm text-slate">
          Informe seu nível (1 a 5) e tempo de experiência para cada competência.
        </p>

        <form onSubmit={adicionarHabilidade} className="mt-4 grid gap-3 rounded-[8px] border border-hairline bg-surface p-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="hab-select" className="mb-1 block text-xs font-medium text-slate">
              Habilidade
            </label>
            <select
              id="hab-select"
              value={novaHabId}
              onChange={(e) => setNovaHabId(e.target.value)}
              className="field-input"
            >
              <option value="">Selecione uma habilidade...</option>
              {disponiveis.map((h) => (
                <option key={h.id_habilidade} value={h.id_habilidade}>
                  {h.nome} ({LABEL_CATEGORIA[h.categoria]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hab-nivel" className="mb-1 block text-xs font-medium text-slate">
              Nível (1 a 5)
            </label>
            <input
              id="hab-nivel"
              type="number"
              min={1}
              max={5}
              required
              value={novoNivel}
              onChange={(e) => setNovoNivel(e.target.value)}
              className="field-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="hab-anos" className="mb-1 block text-xs font-medium text-slate">
              Experiência (anos)
            </label>
            <input
              id="hab-anos"
              type="number"
              min={0}
              max={99}
              step="0.5"
              value={novosAnos}
              onChange={(e) => setNovosAnos(e.target.value)}
              className="field-input tabular-nums"
            />
          </div>
          <div className="sm:col-span-4 flex justify-end">
            <button type="submit" disabled={adicionandoHab} className="btn-primary">
              {adicionandoHab ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Adicionar habilidade</span>
            </button>
          </div>
        </form>

        {habilidades.length === 0 ? (
          <p className="mt-5 text-sm text-slate">Nenhuma habilidade adicionada ao seu perfil ainda.</p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-[8px] border border-hairline">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-surface text-xs font-semibold text-slate">
                <tr>
                  <th className="px-4 py-2.5">Habilidade</th>
                  <th className="px-4 py-2.5">Categoria</th>
                  <th className="px-4 py-2.5">Nível</th>
                  <th className="px-4 py-2.5">Anos de experiência</th>
                  <th className="px-4 py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline-soft">
                {habilidades.map((h) => {
                  const editando = editHabId === h.id_habilidade;
                  const ocupado = ocupadoHabId === h.id_habilidade;
                  return (
                    <tr key={h.id_habilidade}>
                      <td className="px-4 py-3 font-medium text-ink">{h.nome}</td>
                      <td className="px-4 py-3 text-slate">{LABEL_CATEGORIA[h.categoria]}</td>
                      <td className="tabular-nums px-4 py-3">
                        {editando ? (
                          <input
                            type="number"
                            min={1}
                            max={5}
                            aria-label={`Editar nível de ${h.nome}`}
                            value={editNivel}
                            onChange={(e) => setEditNivel(e.target.value)}
                            className="field-input !h-9 !w-20 tabular-nums"
                          />
                        ) : (
                          <span>{h.nivel} / 5</span>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3">
                        {editando ? (
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            aria-label={`Editar anos de experiência de ${h.nome}`}
                            value={editAnos}
                            onChange={(e) => setEditAnos(e.target.value)}
                            className="field-input !h-9 !w-24 tabular-nums"
                          />
                        ) : (
                          <span>{h.anos_experiencia}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {editando ? (
                            <>
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() => salvarEdicaoHabilidade(h.id_habilidade)}
                                className="btn-primary !min-h-[32px] !px-3 !py-1 !text-xs"
                              >
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditHabId(null)}
                                className="btn-ghost !min-h-[32px] !px-2 !py-1 !text-xs"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditHabId(h.id_habilidade);
                                  setEditNivel(String(h.nivel));
                                  setEditAnos(String(h.anos_experiencia));
                                }}
                                className="btn-ghost !min-h-[32px] !px-2.5 !py-1 !text-xs"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                disabled={ocupado}
                                onClick={() => removerHabilidade(h.id_habilidade)}
                                aria-label={`Remover ${h.nome}`}
                                className="rounded p-1.5 text-steel hover:bg-card-tint-rose hover:text-semantic-error"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-[12px] border border-semantic-error/30 bg-card-tint-rose/40 p-6">
        <h2 className="text-base font-semibold text-ink">Exclusão de conta (LGPD)</h2>
        <p className="mt-1 text-sm text-charcoal">
          Ao excluir sua conta, seus dados pessoais, habilidades e candidaturas são removidos permanentemente.
        </p>

        {!confirmandoExclusao ? (
          <button
            type="button"
            onClick={() => setConfirmandoExclusao(true)}
            className="mt-4 rounded-[8px] border border-semantic-error px-4 py-2 text-sm font-medium text-semantic-error hover:bg-card-tint-rose"
          >
            Excluir minha conta
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={excluindoConta}
              onClick={excluirConta}
              className="rounded-[8px] bg-semantic-error px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {excluindoConta ? 'Excluindo...' : 'Confirmar exclusão definitiva'}
            </button>
            <button
              type="button"
              disabled={excluindoConta}
              onClick={() => setConfirmandoExclusao(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
