import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface NavItem {
  to: string;
  label: string;
}

export function Layout({ children }: { children: ReactNode }) {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);

  const itensNavegacao: NavItem[] = [
    { to: '/vagas', label: 'Vagas' },
    ...(usuario?.tipo === 'CANDIDATO'
      ? [
          { to: '/kanban', label: 'Kanban' },
          { to: '/importar', label: 'Importar vaga' },
          { to: '/perfil', label: 'Meu perfil' },
        ]
      : []),
    ...(usuario?.tipo === 'EMPRESA'
      ? [
          { to: '/empresa/vagas', label: 'Minhas vagas' },
          { to: '/empresa/duvidas', label: 'Central de dúvidas' },
        ]
      : []),
    { to: '/relatorios', label: 'Relatórios SQL' },
  ];

  const sair = () => {
    logout();
    setMenuAberto(false);
    navigate('/entrar');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              to="/vagas"
              className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-ink-deep"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-ink-deep text-sm font-semibold text-on-dark">
                M
              </span>
              <span>MatchEstágio</span>
            </Link>

            <nav aria-label="Navegação principal" className="hidden items-center gap-1 lg:flex">
              {itensNavegacao.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-surface text-ink-deep'
                        : 'text-slate hover:bg-surface-soft hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            {usuario ? (
              <>
                <span className="max-w-[220px] truncate text-sm text-slate">
                  {usuario.nome}
                </span>
                <button type="button" onClick={sair} className="btn-secondary !min-h-[36px] !px-3 !py-1.5">
                  <LogOut className="h-4 w-4" />
                  <span>Sair</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/entrar" className="btn-ghost">
                  Entrar
                </Link>
                <Link to="/cadastro" className="btn-primary !min-h-[36px] !px-4 !py-1.5">
                  Criar conta
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuAberto((v) => !v)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuAberto}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-hairline text-ink lg:hidden"
          >
            {menuAberto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuAberto && (
          <div className="border-t border-hairline bg-canvas px-4 py-4 lg:hidden">
            <nav aria-label="Navegação móvel" className="flex flex-col gap-1">
              {itensNavegacao.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuAberto(false)}
                  className={({ isActive }) =>
                    `rounded-[8px] px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-surface text-ink-deep' : 'text-slate hover:bg-surface-soft'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t border-hairline pt-4">
              {usuario ? (
                <>
                  <p className="px-1 text-sm font-medium text-ink">{usuario.nome}</p>
                  <button type="button" onClick={sair} className="btn-secondary w-full">
                    <LogOut className="h-4 w-4" />
                    <span>Sair</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/entrar"
                    onClick={() => setMenuAberto(false)}
                    className="btn-secondary w-full"
                  >
                    Entrar
                  </Link>
                  <Link
                    to="/cadastro"
                    onClick={() => setMenuAberto(false)}
                    className="btn-primary w-full"
                  >
                    Criar conta
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
