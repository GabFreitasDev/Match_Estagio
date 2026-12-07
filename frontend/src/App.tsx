import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RouteGuard } from './components/RouteGuard';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { CadastroPage } from './pages/CadastroPage';
import { EmpresaDuvidasPage } from './pages/EmpresaDuvidasPage';
import { EmpresaVagasPage } from './pages/EmpresaVagasPage';
import { ImportarVagaPage } from './pages/ImportarVagaPage';
import { KanbanPage } from './pages/KanbanPage';
import { LoginPage } from './pages/LoginPage';
import { PerfilPage } from './pages/PerfilPage';
import { RelatoriosPage } from './pages/RelatoriosPage';
import { VagaCandidaturasPage } from './pages/VagaCandidaturasPage';
import { VagaDetalhePage } from './pages/VagaDetalhePage';
import { VagasPage } from './pages/VagasPage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Navigate to="/vagas" replace />} />
              <Route path="/entrar" element={<LoginPage />} />
              <Route path="/cadastro" element={<CadastroPage />} />
              <Route path="/vagas" element={<VagasPage />} />
              <Route path="/vagas/:id" element={<VagaDetalhePage />} />
              <Route path="/relatorios" element={<RelatoriosPage />} />

              <Route
                path="/kanban"
                element={
                  <RouteGuard tipo="CANDIDATO">
                    <KanbanPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/importar"
                element={
                  <RouteGuard tipo="CANDIDATO">
                    <ImportarVagaPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/perfil"
                element={
                  <RouteGuard tipo="CANDIDATO">
                    <PerfilPage />
                  </RouteGuard>
                }
              />

              <Route
                path="/empresa/vagas"
                element={
                  <RouteGuard tipo="EMPRESA">
                    <EmpresaVagasPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/empresa/vagas/:id/candidaturas"
                element={
                  <RouteGuard tipo="EMPRESA">
                    <VagaCandidaturasPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/empresa/duvidas"
                element={
                  <RouteGuard tipo="EMPRESA">
                    <EmpresaDuvidasPage />
                  </RouteGuard>
                }
              />

              <Route path="*" element={<Navigate to="/vagas" replace />} />
            </Routes>
          </Layout>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
