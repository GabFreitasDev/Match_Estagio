import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { TipoUsuario } from '../types/api';
import { LoadingState } from './Feedback';

export function RouteGuard({
  tipo,
  children,
}: {
  tipo?: TipoUsuario;
  children: ReactNode;
}) {
  const { usuario, carregando } = useAuth();
  const location = useLocation();

  if (carregando) {
    return <LoadingState mensagem="Verificando sessão..." />;
  }

  if (!usuario) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }

  if (tipo && usuario.tipo !== tipo) {
    const destino = usuario.tipo === 'EMPRESA' ? '/empresa/vagas' : '/vagas';
    return <Navigate to={destino} replace />;
  }

  return <>{children}</>;
}
