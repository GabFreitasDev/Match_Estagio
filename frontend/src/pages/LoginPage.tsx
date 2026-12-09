import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatarErroApi } from '../lib/api';
import type { TipoUsuario } from '../types/api';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [tipo, setTipo] = useState<TipoUsuario>('CANDIDATO');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const destinoOrigem = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErroForm(null);
    setEnviando(true);
    try {
      const sessao = await login({ email: email.trim(), senha, tipo });
      toast.sucesso(`Bem-vindo(a), ${sessao.nome}.`);
      const padrao = sessao.tipo === 'EMPRESA' ? '/empresa/vagas' : '/vagas';
      navigate(destinoOrigem || padrao, { replace: true });
    } catch (err) {
      const msg = formatarErroApi(err);
      setErroForm(msg);
      toast.erro(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mx-auto max-w-[460px] py-6">
      <div className="mb-6">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Entrar no MatchEstágio
        </h1>
        <p className="mt-1.5 text-sm text-slate">
          Acesse como estudante para acompanhar recomendações e Kanban, ou como empresa para gerir vagas.
        </p>
      </div>

      <div className="card-flat p-6 sm:p-8">
        <div
          role="tablist"
          aria-label="Tipo de conta"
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
                onClick={() => setTipo(opcao)}
                className={`rounded-[6px] px-3 py-2 text-sm font-medium transition-colors ${
                  ativo ? 'bg-canvas text-ink-deep shadow-xs' : 'text-steel hover:text-ink'
                }`}
              >
                {opcao === 'CANDIDATO' ? 'Candidato' : 'Empresa'}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-charcoal">
              E-mail
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tipo === 'CANDIDATO' ? 'nome@aluno.edu.br' : 'rh@empresa.com.br'}
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="login-senha" className="mb-1.5 block text-sm font-medium text-charcoal">
              Senha
            </label>
            <div className="relative">
              <input
                id="login-senha"
                name="senha"
                type={mostrarSenha ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Sua senha"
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
            <span>{enviando ? 'Entrando...' : 'Entrar'}</span>
          </button>
        </form>

        <p className="mt-5 border-t border-hairline-soft pt-4 text-center text-sm text-slate">
          Ainda não possui conta?{' '}
          <Link to="/cadastro" className="font-medium text-link-blue hover:underline">
            Criar cadastro
          </Link>
        </p>
      </div>
    </div>
  );
}
