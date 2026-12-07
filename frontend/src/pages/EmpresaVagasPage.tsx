import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Loader2, Plus, Trash2, Users, X } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { BadgeStatusVaga } from '../components/StatusBadge';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarData, formatarMoeda, LABEL_MODELO, LABEL_STATUS_VAGA } from '../lib/format';
import type { Habilidade, ModeloTrabalho, StatusVaga, Vaga } from '../types/api';

interface HabilidadeFormItem {
  id_habilidade: number;
  nivel_minimo: number;
  obrigatoria: boolean;
  peso_match: number;
}

interface VagaFormState {
  titulo: string;
  descricao: string;
  atividades: string;
  curso_desejado: string;
  periodo_minimo: string;
  modelo_trabalho: ModeloTrabalho | '';
  cidade: string;
  uf: string;
  carga_horaria_semanal: string;
  valor_bolsa: string;
  qtd_vagas: string;
  prazo_inscricao: string;
  status_vaga: 'RASCUNHO' | 'ABERTA';
  beneficios: string[];
  habilidades: HabilidadeFormItem[];
}

const FORM_INICIAL: VagaFormState = {
  titulo: '',
  descricao: '',
  atividades: '',
  curso_desejado: '',
  periodo_minimo: '',
  modelo_trabalho: '',
  cidade: '',
  uf: '',
  carga_horaria_semanal: '30',
  valor_bolsa: '',
  qtd_vagas: '1',
  prazo_inscricao: '',
  status_vaga: 'RASCUNHO',
  beneficios: [],
  habilidades: [],
};

export function EmpresaVagasPage() {
  const toast = useToast();

  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [catalogoHabilidades, setCatalogoHabilidades] = useState<Habilidade[]>([]);
  const [filtroStatus, setFiltroStatus] = useState<StatusVaga | 'TODAS'>('TODAS');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);

  // Formulário criar/editar
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoVaga, setEditandoVaga] = useState<Vaga | null>(null);
  const [form, setForm] = useState<VagaFormState>(FORM_INICIAL);
  const [novoBeneficio, setNovoBeneficio] = useState('');
  const [habSelecionada, setHabSelecionada] = useState('');
  const [salvandoForm, setSalvandoForm] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const qs = filtroStatus === 'TODAS' ? '' : `?status=${filtroStatus}`;
      const [lista, habs] = await Promise.all([
        apiFetch<Vaga[]>(`/vagas/minhas${qs}`),
        apiFetch<Habilidade[]>('/habilidades'),
      ]);
      setVagas(lista);
      setCatalogoHabilidades(habs);
    } catch (err) {
      const msg = formatarErroApi(err);
      setErro(msg);
      toast.erro(msg);
    } finally {
      setCarregando(false);
    }
  }, [filtroStatus, toast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const abrirCriacao = () => {
    setEditandoVaga(null);
    setForm(FORM_INICIAL);
    setNovoBeneficio('');
    setHabSelecionada('');
    setModalAberto(true);
  };

  const abrirEdicao = (v: Vaga) => {
    setEditandoVaga(v);
    setForm({
      titulo: v.titulo,
      descricao: v.descricao || '',
      atividades: v.atividades || '',
      curso_desejado: v.curso_desejado || '',
      periodo_minimo: v.periodo_minimo ? String(v.periodo_minimo) : '',
      modelo_trabalho: v.modelo_trabalho || '',
      cidade: v.cidade || '',
      uf: v.uf || '',
      carga_horaria_semanal: v.carga_horaria_semanal ? String(v.carga_horaria_semanal) : '',
      valor_bolsa: v.valor_bolsa !== null && v.valor_bolsa !== undefined ? String(v.valor_bolsa) : '',
      qtd_vagas: String(v.qtd_vagas || 1),
      prazo_inscricao: v.prazo_inscricao ? String(v.prazo_inscricao).slice(0, 10) : '',
      status_vaga: v.status_vaga === 'ABERTA' ? 'ABERTA' : 'RASCUNHO',
      beneficios: v.beneficios || [],
      habilidades: (v.habilidades || []).map((h) => ({
        id_habilidade: h.id_habilidade,
        nivel_minimo: h.nivel_minimo,
        obrigatoria: h.obrigatoria,
        peso_match: h.peso_match,
      })),
    });
    setNovoBeneficio('');
    setHabSelecionada('');
    setModalAberto(true);
  };

  const adicionarBeneficio = () => {
    const limpo = novoBeneficio.trim();
    if (!limpo) return;
    if (form.beneficios.some((b) => b.toLowerCase() === limpo.toLowerCase())) {
      setNovoBeneficio('');
      return;
    }
    setForm((prev) => ({ ...prev, beneficios: [...prev.beneficios, limpo] }));
    setNovoBeneficio('');
  };

  const adicionarHabilidade = () => {
    const id = Number(habSelecionada);
    if (!id) return;
    if (form.habilidades.some((h) => h.id_habilidade === id)) {
      toast.aviso('Esta habilidade já foi adicionada à vaga.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      habilidades: [
        ...prev.habilidades,
        { id_habilidade: id, nivel_minimo: 2, obrigatoria: false, peso_match: 5 },
      ],
    }));
    setHabSelecionada('');
  };

  const atualizarHabilidade = (idHab: number, patch: Partial<HabilidadeFormItem>) => {
    setForm((prev) => ({
      ...prev,
      habilidades: prev.habilidades.map((h) =>
        h.id_habilidade === idHab ? { ...h, ...patch } : h
      ),
    }));
  };

  const removerHabilidade = (idHab: number) => {
    setForm((prev) => ({
      ...prev,
      habilidades: prev.habilidades.filter((h) => h.id_habilidade !== idHab),
    }));
  };

  const salvarVaga = async (e: FormEvent) => {
    e.preventDefault();
    setSalvandoForm(true);
    try {
      const payload: Record<string, unknown> = {
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim() || null,
        atividades: form.atividades.trim() || null,
        curso_desejado: form.curso_desejado.trim() || null,
        periodo_minimo: form.periodo_minimo ? Number(form.periodo_minimo) : null,
        modelo_trabalho: form.modelo_trabalho || null,
        cidade: form.cidade.trim() || null,
        uf: form.uf.trim() ? form.uf.trim().toUpperCase() : null,
        carga_horaria_semanal: form.carga_horaria_semanal ? Number(form.carga_horaria_semanal) : null,
        valor_bolsa: form.valor_bolsa !== '' ? Number(form.valor_bolsa) : null,
        qtd_vagas: Number(form.qtd_vagas || 1),
        prazo_inscricao: form.prazo_inscricao || null,
        beneficios: form.beneficios,
        habilidades: form.habilidades,
      };

      if (editandoVaga) {
        await apiFetch(`/vagas/${editandoVaga.id_vaga}`, { method: 'PUT', body: payload });
        toast.sucesso('Vaga atualizada com sucesso.');
      } else {
        payload.status_vaga = form.status_vaga;
        await apiFetch('/vagas', { method: 'POST', body: payload });
        toast.sucesso('Vaga criada com sucesso.');
      }
      setModalAberto(false);
      await carregar();
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setSalvandoForm(false);
    }
  };

  const mudarStatus = async (v: Vaga, novoStatus: 'ABERTA' | 'PAUSADA' | 'ENCERRADA') => {
    setOcupadoId(v.id_vaga);
    try {
      await apiFetch(`/vagas/${v.id_vaga}/status`, {
        method: 'PATCH',
        body: { status: novoStatus },
      });
      toast.sucesso(`Status da vaga alterado para ${LABEL_STATUS_VAGA[novoStatus]}.`);
      await carregar();
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setOcupadoId(null);
    }
  };

  const mapaHabs = new Map(catalogoHabilidades.map((h) => [h.id_habilidade, h]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
            Minhas Vagas
          </h1>
          <p className="mt-1 text-sm text-slate">
            Crie rascunhos, publique vagas com benefícios e habilidades ponderadas (peso 1 a 10) e acompanhe candidatos.
          </p>
        </div>

        <button type="button" onClick={abrirCriacao} className="btn-primary">
          <Plus className="h-4 w-4" />
          <span>Nova vaga</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['TODAS', 'RASCUNHO', 'ABERTA', 'PAUSADA', 'ENCERRADA'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFiltroStatus(st)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
              filtroStatus === st
                ? 'border-ink-deep bg-ink-deep text-on-dark'
                : 'border-hairline text-steel hover:text-ink'
            }`}
          >
            {st === 'TODAS' ? 'Todas' : LABEL_STATUS_VAGA[st]}
          </button>
        ))}
      </div>

      {carregando ? (
        <LoadingState mensagem="Carregando vagas da empresa..." />
      ) : erro ? (
        <EmptyState titulo="Erro ao carregar vagas" descricao={erro} />
      ) : vagas.length === 0 ? (
        <EmptyState
          titulo="Nenhuma vaga encontrada"
          descricao="Publique uma nova oportunidade ou altere o filtro de situação."
          acao={
            <button type="button" onClick={abrirCriacao} className="btn-primary">
              Criar primeira vaga
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {vagas.map((v) => {
            const ocupado = ocupadoId === v.id_vaga;
            return (
              <article
                key={v.id_vaga}
                className="card-flat flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <BadgeStatusVaga status={v.status_vaga} />
                    <span className="tabular-nums text-xs text-steel">
                      {formatarMoeda(v.valor_bolsa)}
                    </span>
                    <span className="text-xs text-steel">
                      · {v.modelo_trabalho ? LABEL_MODELO[v.modelo_trabalho] : 'Modelo não definido'}
                    </span>
                    <span className="tabular-nums text-xs text-steel">
                      · Prazo: {formatarData(v.prazo_inscricao)}
                    </span>
                  </div>

                  <h2 className="mt-1.5 text-lg font-semibold text-ink">
                    <Link to={`/vagas/${v.id_vaga}`} className="hover:text-primary">
                      {v.titulo}
                    </Link>
                  </h2>

                  <p className="tabular-nums mt-1 text-xs text-slate">
                    {v.curso_desejado || 'Sem curso definido'} · {v.beneficios?.length || 0} benefícios ·{' '}
                    {v.habilidades?.length || 0} habilidades configuradas
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/empresa/vagas/${v.id_vaga}/candidaturas`}
                    className="btn-secondary !min-h-[36px] !px-3 !py-1.5"
                  >
                    <Users className="h-4 w-4" />
                    <span>Candidatos</span>
                  </Link>

                  {v.status_vaga !== 'ENCERRADA' && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => abrirEdicao(v)}
                      className="btn-secondary !min-h-[36px] !px-3 !py-1.5"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>Editar</span>
                    </button>
                  )}

                  {(v.status_vaga === 'RASCUNHO' || v.status_vaga === 'PAUSADA') && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(v, 'ABERTA')}
                      className="btn-primary !min-h-[36px] !px-3 !py-1.5"
                    >
                      {v.status_vaga === 'RASCUNHO' ? 'Publicar' : 'Reabrir'}
                    </button>
                  )}

                  {v.status_vaga === 'ABERTA' && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(v, 'PAUSADA')}
                      className="btn-secondary !min-h-[36px] !px-3 !py-1.5"
                    >
                      Pausar
                    </button>
                  )}

                  {v.status_vaga !== 'ENCERRADA' && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => mudarStatus(v, 'ENCERRADA')}
                      className="btn-ghost !min-h-[36px] !text-semantic-error"
                    >
                      Encerrar
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-vaga-titulo"
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-6"
        >
          <div className="my-4 w-full max-w-3xl rounded-[12px] border border-hairline bg-canvas p-6 shadow-[0_16px_48px_-8px_rgba(15,15,15,0.2)] sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-hairline pb-4">
              <h2 id="modal-vaga-titulo" className="text-xl font-semibold text-ink">
                {editandoVaga ? 'Editar vaga' : 'Nova vaga de estágio'}
              </h2>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                aria-label="Fechar modal"
                className="rounded-[6px] p-1.5 text-steel hover:bg-surface"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={salvarVaga} className="space-y-5">
              <div>
                <label htmlFor="vaga-titulo" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Título da vaga *
                </label>
                <input
                  id="vaga-titulo"
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  className="field-input"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="vaga-curso" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Curso desejado
                  </label>
                  <input
                    id="vaga-curso"
                    type="text"
                    maxLength={100}
                    value={form.curso_desejado}
                    onChange={(e) => setForm({ ...form, curso_desejado: e.target.value })}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="vaga-modelo" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Modelo de trabalho
                  </label>
                  <select
                    id="vaga-modelo"
                    value={form.modelo_trabalho}
                    onChange={(e) =>
                      setForm({ ...form, modelo_trabalho: e.target.value as ModeloTrabalho | '' })
                    }
                    className="field-input"
                  >
                    <option value="">Selecione...</option>
                    <option value="PRESENCIAL">Presencial</option>
                    <option value="HIBRIDO">Híbrido</option>
                    <option value="REMOTO">Remoto</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="vaga-prazo" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Prazo de inscrição
                  </label>
                  <input
                    id="vaga-prazo"
                    type="date"
                    value={form.prazo_inscricao}
                    onChange={(e) => setForm({ ...form, prazo_inscricao: e.target.value })}
                    className="field-input tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label htmlFor="vaga-bolsa" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Bolsa (R$)
                  </label>
                  <input
                    id="vaga-bolsa"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.valor_bolsa}
                    onChange={(e) => setForm({ ...form, valor_bolsa: e.target.value })}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="vaga-carga" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Carga (1..40h)
                  </label>
                  <input
                    id="vaga-carga"
                    type="number"
                    min={1}
                    max={40}
                    value={form.carga_horaria_semanal}
                    onChange={(e) => setForm({ ...form, carga_horaria_semanal: e.target.value })}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="vaga-periodo" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Período mín.
                  </label>
                  <input
                    id="vaga-periodo"
                    type="number"
                    min={1}
                    value={form.periodo_minimo}
                    onChange={(e) => setForm({ ...form, periodo_minimo: e.target.value })}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="vaga-qtd" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Qtd. vagas
                  </label>
                  <input
                    id="vaga-qtd"
                    type="number"
                    min={1}
                    required
                    value={form.qtd_vagas}
                    onChange={(e) => setForm({ ...form, qtd_vagas: e.target.value })}
                    className="field-input tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="vaga-cidade" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Cidade
                  </label>
                  <input
                    id="vaga-cidade"
                    type="text"
                    maxLength={100}
                    value={form.cidade}
                    onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="vaga-uf" className="mb-1.5 block text-sm font-medium text-charcoal">
                    UF
                  </label>
                  <input
                    id="vaga-uf"
                    type="text"
                    maxLength={2}
                    value={form.uf}
                    onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
                    className="field-input uppercase"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="vaga-desc" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Descrição
                </label>
                <textarea
                  id="vaga-desc"
                  rows={3}
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  className="field-textarea"
                />
              </div>

              <div>
                <label htmlFor="vaga-ativ" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Atividades
                </label>
                <textarea
                  id="vaga-ativ"
                  rows={2}
                  value={form.atividades}
                  onChange={(e) => setForm({ ...form, atividades: e.target.value })}
                  className="field-textarea"
                />
              </div>

              {/* Benefícios (vaga_beneficio) */}
              <div className="rounded-[8px] border border-hairline bg-surface p-4">
                <label htmlFor="vaga-beneficio-input" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Benefícios (tabela vaga_beneficio)
                </label>
                <div className="flex gap-2">
                  <input
                    id="vaga-beneficio-input"
                    type="text"
                    maxLength={100}
                    value={novoBeneficio}
                    onChange={(e) => setNovoBeneficio(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        adicionarBeneficio();
                      }
                    }}
                    placeholder="Ex.: Vale Refeição, Plano de Saúde..."
                    className="field-input"
                  />
                  <button type="button" onClick={adicionarBeneficio} className="btn-secondary shrink-0">
                    Adicionar
                  </button>
                </div>
                {form.beneficios.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {form.beneficios.map((b) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-hairline bg-canvas px-2.5 py-1 text-xs font-medium text-ink"
                      >
                        <span>{b}</span>
                        <button
                          type="button"
                          aria-label={`Remover benefício ${b}`}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              beneficios: prev.beneficios.filter((x) => x !== b),
                            }))
                          }
                          className="text-steel hover:text-semantic-error"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Habilidades com peso_match 1..10 */}
              <div className="rounded-[8px] border border-hairline bg-surface p-4">
                <label htmlFor="vaga-hab-select" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Habilidades exigidas e peso no match (1 a 10)
                </label>
                <div className="flex gap-2">
                  <select
                    id="vaga-hab-select"
                    value={habSelecionada}
                    onChange={(e) => setHabSelecionada(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Selecionar habilidade...</option>
                    {catalogoHabilidades.map((h) => (
                      <option key={h.id_habilidade} value={h.id_habilidade}>
                        {h.nome}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={adicionarHabilidade} className="btn-secondary shrink-0">
                    Incluir
                  </button>
                </div>

                {form.habilidades.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {form.habilidades.map((item) => {
                      const info = mapaHabs.get(item.id_habilidade);
                      return (
                        <div
                          key={item.id_habilidade}
                          className="flex flex-wrap items-center gap-3 rounded-[8px] border border-hairline bg-canvas px-3 py-2.5 text-sm"
                        >
                          <span className="min-w-[140px] flex-1 font-medium text-ink">
                            {info?.nome || `#${item.id_habilidade}`}
                          </span>
                          <label className="flex items-center gap-1.5 text-xs text-slate">
                            <span>Nível (1..5)</span>
                            <input
                              type="number"
                              min={1}
                              max={5}
                              value={item.nivel_minimo}
                              onChange={(e) =>
                                atualizarHabilidade(item.id_habilidade, {
                                  nivel_minimo: Number(e.target.value) || 1,
                                })
                              }
                              className="field-input !h-8 !w-16 tabular-nums !px-2"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs text-slate">
                            <span>Peso (1..10)</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={item.peso_match}
                              onChange={(e) =>
                                atualizarHabilidade(item.id_habilidade, {
                                  peso_match: Number(e.target.value) || 1,
                                })
                              }
                              className="field-input !h-8 !w-16 tabular-nums !px-2"
                            />
                          </label>
                          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-charcoal">
                            <input
                              type="checkbox"
                              checked={item.obrigatoria}
                              onChange={(e) =>
                                atualizarHabilidade(item.id_habilidade, {
                                  obrigatoria: e.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-primary"
                            />
                            <span>Obrigatória</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => removerHabilidade(item.id_habilidade)}
                            aria-label={`Remover habilidade ${info?.nome || item.id_habilidade}`}
                            className="rounded p-1 text-steel hover:bg-card-tint-rose hover:text-semantic-error"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!editandoVaga && (
                <div>
                  <label htmlFor="vaga-status-inicial" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Situação inicial
                  </label>
                  <select
                    id="vaga-status-inicial"
                    value={form.status_vaga}
                    onChange={(e) =>
                      setForm({ ...form, status_vaga: e.target.value as 'RASCUNHO' | 'ABERTA' })
                    }
                    className="field-input"
                  >
                    <option value="RASCUNHO">Salvar como Rascunho (só título obrigatório)</option>
                    <option value="ABERTA">Publicar imediatamente como Aberta</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-hairline pt-4">
                <button type="button" onClick={() => setModalAberto(false)} className="btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={salvandoForm} className="btn-primary">
                  {salvandoForm && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editandoVaga ? 'Salvar alterações' : 'Criar vaga'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
