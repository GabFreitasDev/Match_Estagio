import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatarErroApi } from '../lib/api';
import type { TipoUsuario } from '../types/api';

export function CadastroPage() {
  const { cadastrarCandidato, cadastrarEmpresa } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [tipo, setTipo] = useState<TipoUsuario>('CANDIDATO');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Candidato
  const [nome, setNome] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candSenha, setCandSenha] = useState('');
  const [curso, setCurso] = useState('');
  const [instituicao, setInstituicao] = useState('');
  const [periodoAtual, setPeriodoAtual] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [linkPerfil, setLinkPerfil] = useState('');
  const [aceiteLgpd, setAceiteLgpd] = useState(false);

  // Empresa
  const [razaoSocial, setRazaoSocial] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empSenha, setEmpSenha] = useState('');
  const [setor, setSetor] = useState('');
  const [site, setSite] = useState('');
  const [descricao, setDescricao] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErroForm(null);

    if (tipo === 'CANDIDATO' && !aceiteLgpd) {
      const msg = 'É necessário aceitar os termos da LGPD para concluir o cadastro.';
      setErroForm(msg);
      toast.aviso(msg);
      return;
    }

    setEnviando(true);
    try {
      if (tipo === 'CANDIDATO') {
        const payload: Record<string, unknown> = {
          nome: nome.trim(),
          email: candEmail.trim(),
          senha: candSenha,
          curso: curso.trim(),
          aceite_lgpd: true,
        };
        if (instituicao.trim()) payload.instituicao = instituicao.trim();
        if (periodoAtual.trim()) payload.periodo_atual = Number(periodoAtual);
        if (cidade.trim()) payload.cidade = cidade.trim();
        if (uf.trim()) payload.uf = uf.trim().toUpperCase();
        if (linkPerfil.trim()) payload.link_perfil = linkPerfil.trim();

        await cadastrarCandidato(payload);
        toast.sucesso('Cadastro de candidato concluído com sucesso.');
        navigate('/perfil', { replace: true });
      } else {
        const payload: Record<string, unknown> = {
          razao_social: razaoSocial.trim(),
          cnpj: cnpj.trim(),
          email: empEmail.trim(),
          senha: empSenha,
        };
        if (setor.trim()) payload.setor = setor.trim();
        if (site.trim()) payload.site = site.trim();
        if (descricao.trim()) payload.descricao = descricao.trim();

        await cadastrarEmpresa(payload);
        toast.sucesso('Cadastro de empresa concluído com sucesso.');
        navigate('/empresa/vagas', { replace: true });
      }
    } catch (err) {
      const msg = formatarErroApi(err);
      setErroForm(msg);
      toast.erro(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mx-auto max-w-[600px] py-4">
      <div className="mb-6">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Criar conta no MatchEstágio
        </h1>
        <p className="mt-1.5 text-sm text-slate">
          Escolha seu perfil para começar a usar a plataforma.
        </p>
      </div>

      <div className="card-flat p-6 sm:p-8">
        <div
          role="tablist"
          aria-label="Perfil de cadastro"
          className="mb-6 grid grid-cols-2 gap-1 rounded-[8px] border border-hairline bg-surface p-1"
        >
          {(['CANDIDATO', 'EMPRESA'] as TipoUsuario[]).map((opcao) => {
            const ativo = tipo === opcao;
            return (
              <button
                key={opcao}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => {
                  setTipo(opcao);
                  setErroForm(null);
                }}
                className={`rounded-[6px] px-3 py-2 text-sm font-medium transition-colors ${
                  ativo ? 'bg-canvas text-ink-deep shadow-xs' : 'text-steel hover:text-ink'
                }`}
              >
                {opcao === 'CANDIDATO' ? 'Sou Candidato' : 'Sou Empresa'}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tipo === 'CANDIDATO' ? (
            <>
              <div>
                <label htmlFor="cad-nome" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Nome completo *
                </label>
                <input
                  id="cad-nome"
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  autoComplete="name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="field-input"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cad-email" className="mb-1.5 block text-sm font-medium text-charcoal">
                    E-mail *
                  </label>
                  <input
                    id="cad-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={candEmail}
                    onChange={(e) => setCandEmail(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cad-senha" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Senha (mín. 8 caracteres) *
                  </label>
                  <div className="relative">
                    <input
                      id="cad-senha"
                      type={mostrarSenha ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      value={candSenha}
                      onChange={(e) => setCandSenha(e.target.value)}
                      className="field-input !pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((v) => !v)}
                      aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[6px] p-1.5 text-steel hover:bg-surface hover:text-ink"
                    >
                      {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cad-curso" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Curso *
                  </label>
                  <input
                    id="cad-curso"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={curso}
                    onChange={(e) => setCurso(e.target.value)}
                    placeholder="Ex.: Ciência da Computação"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cad-instituicao" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Instituição
                  </label>
                  <input
                    id="cad-instituicao"
                    type="text"
                    maxLength={150}
                    value={instituicao}
                    onChange={(e) => setInstituicao(e.target.value)}
                    placeholder="Ex.: UFPE"
                    className="field-input"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="cad-periodo" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Período atual
                  </label>
                  <input
                    id="cad-periodo"
                    type="number"
                    min={1}
                    max={20}
                    value={periodoAtual}
                    onChange={(e) => setPeriodoAtual(e.target.value)}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="cad-cidade" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Cidade
                  </label>
                  <input
                    id="cad-cidade"
                    type="text"
                    maxLength={100}
                    autoComplete="address-level2"
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="cad-uf" className="mb-1.5 block text-sm font-medium text-charcoal">
                    UF
                  </label>
                  <input
                    id="cad-uf"
                    type="text"
                    maxLength={2}
                    autoComplete="address-level1"
                    value={uf}
                    onChange={(e) => setUf(e.target.value.toUpperCase())}
                    placeholder="PE"
                    className="field-input uppercase"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cad-link" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Link do perfil (GitHub ou LinkedIn)
                </label>
                <input
                  id="cad-link"
                  type="url"
                  maxLength={255}
                  value={linkPerfil}
                  onChange={(e) => setLinkPerfil(e.target.value)}
                  placeholder="https://github.com/usuario"
                  className="field-input"
                />
              </div>

              <div className="rounded-[8px] border border-hairline bg-surface p-3.5">
                <label className="flex cursor-pointer items-start gap-3 text-sm text-charcoal">
                  <input
                    id="cad-lgpd"
                    type="checkbox"
                    checked={aceiteLgpd}
                    onChange={(e) => setAceiteLgpd(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-hairline-strong accent-primary"
                  />
                  <span>
                    Concordo com o tratamento dos meus dados acadêmicos e profissionais conforme a{' '}
                    <strong>LGPD</strong> para recomendação de vagas e acompanhamento de candidaturas. *
                  </span>
                </label>
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="emp-razao" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Razão social *
                  </label>
                  <input
                    id="emp-razao"
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    autoComplete="organization"
                    value={razaoSocial}
                    onChange={(e) => setRazaoSocial(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="emp-cnpj" className="mb-1.5 block text-sm font-medium text-charcoal">
                    CNPJ (14 dígitos) *
                  </label>
                  <input
                    id="emp-cnpj"
                    type="text"
                    required
                    value={cnpj}
                    onChange={(e) => setCnpj(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    className="field-input tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="emp-email" className="mb-1.5 block text-sm font-medium text-charcoal">
                    E-mail corporativo *
                  </label>
                  <input
                    id="emp-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="emp-senha" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Senha (mín. 8 caracteres) *
                  </label>
                  <div className="relative">
                    <input
                      id="emp-senha"
                      type={mostrarSenha ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      value={empSenha}
                      onChange={(e) => setEmpSenha(e.target.value)}
                      className="field-input !pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenha((v) => !v)}
                      aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[6px] p-1.5 text-steel hover:bg-surface hover:text-ink"
                    >
                      {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="emp-setor" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Setor de atuação
                  </label>
                  <input
                    id="emp-setor"
                    type="text"
                    maxLength={100}
                    value={setor}
                    onChange={(e) => setSetor(e.target.value)}
                    placeholder="Ex.: Tecnologia da Informação"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="emp-site" className="mb-1.5 block text-sm font-medium text-charcoal">
                    Site institucional
                  </label>
                  <input
                    id="emp-site"
                    type="url"
                    maxLength={255}
                    value={site}
                    onChange={(e) => setSite(e.target.value)}
                    placeholder="https://empresa.com.br"
                    className="field-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="emp-desc" className="mb-1.5 block text-sm font-medium text-charcoal">
                  Descrição da empresa
                </label>
                <textarea
                  id="emp-desc"
                  rows={3}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="field-textarea"
                />
              </div>
            </>
          )}

          {erroForm && (
            <div
              role="alert"
              className="rounded-[8px] border border-semantic-error/40 bg-card-tint-rose px-3.5 py-2.5 text-sm text-ink"
            >
              {erroForm}
            </div>
          )}

          <button type="submit" disabled={enviando} className="btn-primary w-full">
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{enviando ? 'Cadastrando...' : 'Concluir cadastro'}</span>
          </button>
        </form>

        <p className="mt-5 border-t border-hairline-soft pt-4 text-center text-sm text-slate">
          Já tem uma conta?{' '}
          <Link to="/entrar" className="font-medium text-link-blue hover:underline">
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  );
}
