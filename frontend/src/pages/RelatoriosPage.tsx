import { useCallback, useEffect, useState } from 'react';
import { Code2, Copy, RefreshCw } from 'lucide-react';
import { EmptyState, LoadingState } from '../components/Feedback';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarData, formatarDataHora, formatarMoeda, formatarNumero, formatarPercentual } from '../lib/format';
import type { RelatorioSQL, RelatoriosTodasResponse } from '../types/api';

function formatarCelula(coluna: string, valor: unknown): string {
  if (valor === null || valor === undefined) return '—';
  const col = coluna.toLowerCase();
  if (col.includes('bolsa')) return formatarMoeda(valor as number | string);
  if (col === 'taxa_match') return formatarPercentual(valor as number | string);
  if (col === 'prazo_inscricao') return formatarData(String(valor));
  if (col === 'data_candidatura') return formatarDataHora(String(valor));
  if (typeof valor === 'number' || (typeof valor === 'string' && /^-?\d+(\.\d+)?$/.test(valor))) {
    return formatarNumero(valor);
  }
  return String(valor);
}

function ehColunaNumerica(coluna: string): boolean {
  const col = coluna.toLowerCase();
  return (
    col.includes('total') ||
    col.includes('qtd') ||
    col.includes('vagas') ||
    col.includes('bolsa') ||
    col.includes('dias') ||
    col.includes('taxa')
  );
}

export function RelatoriosPage() {
  const toast = useToast();

  const [relatorios, setRelatorios] = useState<RelatorioSQL[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [sqlVisivel, setSqlVisivel] = useState<Record<number, boolean>>({});
  const [atualizandoNumero, setAtualizandoNumero] = useState<number | null>(null);

  const carregarTodos = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const resp = await apiFetch<RelatoriosTodasResponse>('/relatorios/todas');
      setRelatorios(resp.relatorios);
    } catch (err) {
      const msg = formatarErroApi(err);
      setErro(msg);
      toast.erro(msg);
    } finally {
      setCarregando(false);
    }
  }, [toast]);

  useEffect(() => {
    void carregarTodos();
  }, [carregarTodos]);

  const recarregarUm = async (numero: number) => {
    setAtualizandoNumero(numero);
    try {
      const atualizado = await apiFetch<RelatorioSQL>(`/relatorios/${numero}`);
      setRelatorios((prev) =>
        prev.map((r) => (r.numero === numero ? atualizado : r))
      );
      toast.sucesso(`Consulta ${numero} atualizada.`);
    } catch (err) {
      toast.erro(formatarErroApi(err));
    } finally {
      setAtualizandoNumero(null);
    }
  };

  const copiarSql = async (sql: string, numero: number) => {
    try {
      await navigator.clipboard.writeText(sql);
      toast.sucesso(`SQL da Consulta ${numero} copiado.`);
    } catch {
      toast.erro('Não foi possível copiar o SQL para a área de transferência.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
            Painel de Relatórios SQL
          </h1>
          <p className="mt-1 text-sm text-slate">
            Execução ao vivo no PostgreSQL (Neon) das 12 consultas definidas na Seção 11 do documento do projeto.
          </p>
        </div>

        <button
          type="button"
          disabled={carregando}
          onClick={carregarTodos}
          className="btn-secondary"
        >
          <RefreshCw className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />
          <span>Atualizar todos</span>
        </button>
      </div>

      {carregando ? (
        <LoadingState mensagem="Executando as 12 consultas SQL no PostgreSQL..." />
      ) : erro ? (
        <EmptyState titulo="Erro ao executar relatórios" descricao={erro} />
      ) : (
        <>
          <nav aria-label="Índice dos relatórios" className="flex flex-wrap gap-1.5">
            {relatorios.map((r) => (
              <a
                key={r.numero}
                href={`#consulta-${r.numero}`}
                className="tabular-nums rounded-[6px] border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-charcoal hover:border-hairline-strong hover:text-ink"
              >
                #{r.numero}
              </a>
            ))}
          </nav>

          <div className="space-y-5">
            {relatorios.map((rel) => {
              const colunas = rel.dados.length > 0 ? Object.keys(rel.dados[0]) : [];
              const mostrandoSql = Boolean(sqlVisivel[rel.numero]);
              const atualizando = atualizandoNumero === rel.numero;

              return (
                <section
                  key={rel.numero}
                  id={`consulta-${rel.numero}`}
                  className="card-flat p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-4 border-b border-hairline pb-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-steel">
                        <span className="tabular-nums font-semibold text-primary">
                          Consulta {rel.numero}
                        </span>
                        <span>·</span>
                        <span>Tabelas: {rel.tabelas.join(', ')}</span>
                        <span>·</span>
                        <span>Recursos: {rel.recursos_sql.join(', ')}</span>
                      </div>
                      <h2 className="mt-1 text-lg font-semibold text-ink">{rel.titulo}</h2>
                      <p className="mt-1 text-sm text-slate">{rel.descricao}</p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className="tabular-nums rounded-[6px] bg-surface px-2.5 py-1 text-xs font-semibold text-charcoal">
                        {rel.total_registros}{' '}
                        {rel.total_registros === 1 ? 'registro' : 'registros'}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setSqlVisivel((prev) => ({
                            ...prev,
                            [rel.numero]: !prev[rel.numero],
                          }))
                        }
                        aria-expanded={mostrandoSql}
                        className="btn-secondary !min-h-[36px] !px-3 !py-1.5"
                      >
                        <Code2 className="h-4 w-4" />
                        <span>{mostrandoSql ? 'Ocultar SQL' : 'Ver SQL'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={atualizando}
                        onClick={() => recarregarUm(rel.numero)}
                        aria-label={`Recarregar consulta ${rel.numero}`}
                        className="btn-ghost !min-h-[36px] !px-2.5"
                      >
                        <RefreshCw className={`h-4 w-4 ${atualizando ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {mostrandoSql && (
                    <div className="mt-4 rounded-[8px] border border-hairline bg-surface p-4">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate">
                          Comando SQL (PostgreSQL)
                        </span>
                        <button
                          type="button"
                          onClick={() => copiarSql(rel.sql, rel.numero)}
                          aria-label={`Copiar SQL da consulta ${rel.numero}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-link-blue hover:underline"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copiar</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-ink">
                        <code>{rel.sql}</code>
                      </pre>
                    </div>
                  )}

                  {rel.dados.length === 0 ? (
                    <p className="mt-4 text-sm text-slate">
                      A consulta foi executada sem erros, mas não retornou registros no momento.
                    </p>
                  ) : (
                    <div className="mt-4 overflow-x-auto rounded-[8px] border border-hairline">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-hairline bg-surface text-xs font-semibold text-slate">
                          <tr>
                            {colunas.map((col) => (
                              <th key={col} className="whitespace-nowrap px-4 py-2.5">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline-soft">
                          {rel.dados.map((linha, idx) => (
                            <tr key={idx}>
                              {colunas.map((col) => (
                                <td
                                  key={col}
                                  className={`px-4 py-2.5 text-ink ${
                                    ehColunaNumerica(col) ? 'tabular-nums' : ''
                                  }`}
                                >
                                  {formatarCelula(col, linha[col])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
