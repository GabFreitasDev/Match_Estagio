import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, obterToken, salvarToken } from '../lib/api';
import type { Candidato, Empresa, TipoUsuario } from '../types/api';

interface SessaoUsuario {
  tipo: TipoUsuario;
  id: number;
  nome: string;
  dados: Candidato | Empresa;
}

interface AuthContextValue {
  usuario: SessaoUsuario | null;
  carregando: boolean;
  login: (payload: { email: string; senha: string; tipo: TipoUsuario }) => Promise<SessaoUsuario>;
  cadastrarCandidato: (payload: Record<string, unknown>) => Promise<SessaoUsuario>;
  cadastrarEmpresa: (payload: Record<string, unknown>) => Promise<SessaoUsuario>;
  logout: () => void;
  recarregarUsuario: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extrairSessao(tipo: TipoUsuario, dados: Candidato | Empresa): SessaoUsuario {
  if (tipo === 'EMPRESA') {
    const emp = dados as Empresa;
    return { tipo, id: emp.id_empresa, nome: emp.razao_social, dados: emp };
  }
  const cand = dados as Candidato;
  return { tipo, id: cand.id_candidato, nome: cand.nome, dados: cand };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<SessaoUsuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregarUsuario = useCallback(async () => {
    const token = obterToken();
    if (!token) {
      setUsuario(null);
      setCarregando(false);
      return;
    }
    try {
      const resp = await apiFetch<{ tipo: TipoUsuario; usuario: Candidato | Empresa }>('/auth/me');
      setUsuario(extrairSessao(resp.tipo, resp.usuario));
    } catch {
      salvarToken(null);
      setUsuario(null);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void recarregarUsuario();
  }, [recarregarUsuario]);

  const login = useCallback(
    async (payload: { email: string; senha: string; tipo: TipoUsuario }) => {
      const resp = await apiFetch<{
        token: string;
        usuario: { id: number; nome: string; tipo: TipoUsuario };
      }>('/auth/login', { method: 'POST', body: payload, token: null });
      salvarToken(resp.token);
      const me = await apiFetch<{ tipo: TipoUsuario; usuario: Candidato | Empresa }>('/auth/me', {
        token: resp.token,
      });
      const sessao = extrairSessao(me.tipo, me.usuario);
      setUsuario(sessao);
      return sessao;
    },
    []
  );

  const cadastrarCandidato = useCallback(async (payload: Record<string, unknown>) => {
    const resp = await apiFetch<{ candidato: Candidato; token: string }>(
      '/auth/candidatos/cadastro',
      { method: 'POST', body: payload, token: null }
    );
    salvarToken(resp.token);
    const sessao = extrairSessao('CANDIDATO', resp.candidato);
    setUsuario(sessao);
    return sessao;
  }, []);

  const cadastrarEmpresa = useCallback(async (payload: Record<string, unknown>) => {
    const resp = await apiFetch<{ empresa: Empresa; token: string }>('/auth/empresas/cadastro', {
      method: 'POST',
      body: payload,
      token: null,
    });
    salvarToken(resp.token);
    const sessao = extrairSessao('EMPRESA', resp.empresa);
    setUsuario(sessao);
    return sessao;
  }, []);

  const logout = useCallback(() => {
    salvarToken(null);
    setUsuario(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        usuario,
        carregando,
        login,
        cadastrarCandidato,
        cadastrarEmpresa,
        logout,
        recarregarUsuario,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return ctx;
}
