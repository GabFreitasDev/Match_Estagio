import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2, UploadCloud } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { apiFetch, formatarErroApi } from '../lib/api';
import { formatarData, formatarMoeda, LABEL_MODELO } from '../lib/format';
import type { Candidatura, Vaga } from '../types/api';

interface ImportarVagaResponse {
  vaga: Vaga;
  empresa_importada_criada: boolean;
  modelo_ia: string;
  candidatura?: Candidatura;
}

export function ImportarVagaPage() {
  const toast = useToast();

  const [urlOrigem, setUrlOrigem] = useState('');
  const [plataforma, setPlataforma] = useState('');
  const [textoVaga, setTextoVaga] = useState('');
  const [adicionarKanban, setAdicionarKanban] = useState(true);
  const [importando, setImportando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ImportarVagaResponse | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErroForm(null);
    setImportando(true);
    try {
      const payload: Record<string, unknown> = {
        url_origem: urlOrigem.trim(),
        adicionar_kanban: adicionarKanban,
      };
      if (plataforma.trim()) payload.plataforma_origem = plataforma.trim();
      if (textoVaga.trim()) payload.texto_vaga = textoVaga.trim();

      const resp = await apiFetch<ImportarVagaResponse>('/vagas/importar', {
        method: 'POST',
        body: payload,
      });
      setResultado(resp);
      toast.sucesso('Vaga externa importada com IA e salva no catálogo.');
    } catch (err) {
      const msg = formatarErroApi(err);
      setErroForm(msg);
      toast.erro(msg);
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Importar Vaga Externa com IA
        </h1>
        <p className="mt-1 text-sm text-slate">
          Informe a URL e, opcionalmente, o texto da vaga de outras plataformas (LinkedIn, Gupy, Indeed). A IA estrutura os requisitos e cria automaticamente a empresa de origem.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card-flat space-y-4 p-6 sm:p-8">
        <div>
          <label htmlFor="imp-url" className="mb-1.5 block text-sm font-medium text-charcoal">
            URL original da vaga *
          </label>
          <input
            id="imp-url"
            type="url"
            required
            value={urlOrigem}
            onChange={(e) => setUrlOrigem(e.target.value)}
            placeholder="https://www.linkedin.com/jobs/view/..."
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="imp-plataforma" className="mb-1.5 block text-sm font-medium text-charcoal">
            Plataforma de origem (opcional)
          </label>
          <input
            id="imp-plataforma"
            type="text"
            maxLength={50}
            value={plataforma}
            onChange={(e) => setPlataforma(e.target.value)}
            placeholder="Ex.: LinkedIn, Gupy, Indeed (detectado pela URL se omitido)"
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="imp-texto" className="mb-1.5 block text-sm font-medium text-charcoal">
            Texto / descrição da vaga (recomendado caso o site bloqueie leitura automática)
          </label>
          <textarea
            id="imp-texto"
            rows={6}
            value={textoVaga}
            onChange={(e) => setTextoVaga(e.target.value)}
            placeholder="Cole aqui a descrição completa, requisitos, bolsa e benefícios..."
            className="field-textarea"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-charcoal">
          <input
            type="checkbox"
            checked={adicionarKanban}
            onChange={(e) => setAdicionarKanban(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span>Adicionar vaga automaticamente na coluna "Salva" do meu Kanban</span>
        </label>

        {erroForm && (
          <div
            role="alert"
            className="rounded-[8px] border border-semantic-error/40 bg-card-tint-rose px-3.5 py-2.5 text-sm text-ink"
          >
            {erroForm}
          </div>
        )}

        <button type="submit" disabled={importando} className="btn-primary">
          {importando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UploadCloud className="h-4 w-4" />
          )}
          <span>{importando ? 'Extraindo dados com IA...' : 'Importar vaga'}</span>
        </button>
      </form>

      {resultado && (
        <section className="card-flat p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
            <div>
              <p className="text-xs font-medium text-steel">
                {resultado.vaga.empresa_nome} · {resultado.vaga.plataforma_origem} · Modelo IA:{' '}
                {resultado.modelo_ia}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-ink">{resultado.vaga.titulo}</h2>
            </div>
            <span className="rounded-[6px] bg-card-tint-mint px-2.5 py-1 text-xs font-semibold text-brand-green">
              Importada com sucesso
            </span>
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
            <div>
              <dt className="text-xs text-steel">Bolsa</dt>
              <dd className="tabular-nums font-semibold text-ink">
                {formatarMoeda(resultado.vaga.valor_bolsa)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel">Modelo</dt>
              <dd className="font-medium text-ink">
                {resultado.vaga.modelo_trabalho
                  ? LABEL_MODELO[resultado.vaga.modelo_trabalho]
                  : 'Não informado'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel">Prazo</dt>
              <dd className="tabular-nums font-medium text-ink">
                {formatarData(resultado.vaga.prazo_inscricao)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link to={`/vagas/${resultado.vaga.id_vaga}`} className="btn-primary">
              <span>Abrir vaga importada</span>
              <ExternalLink className="h-4 w-4" />
            </Link>
            {resultado.candidatura && (
              <Link to="/kanban" className="btn-secondary">
                Ver no Kanban
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
