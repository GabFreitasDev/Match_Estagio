const TOKEN_KEY = 'matchestagio_token';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export interface CampoErro {
  campo: string;
  mensagem: string;
}

export class ApiError extends Error {
  status: number;
  detalhes?: CampoErro[];

  constructor(message: string, status: number, detalhes?: CampoErro[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detalhes = detalhes;
  }
}

export function obterToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function salvarToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function formatarErroApi(err: unknown, fallback = 'Ocorreu um erro ao se comunicar com o servidor.'): string {
  if (err instanceof ApiError) {
    if (err.detalhes?.length) {
      const primeiro = err.detalhes[0];
      return `${err.message} (${primeiro.campo ? `${primeiro.campo}: ` : ''}${primeiro.mensagem})`;
    }
    return err.message;
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

interface FetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string | null;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { body, token, headers, ...rest } = options;
  const authToken = token !== undefined ? token : obterToken();

  const finalHeaders = new Headers(headers);
  if (body !== undefined && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  if (authToken) {
    finalHeaders.set('Authorization', `Bearer ${authToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Não foi possível conectar à API em ${API_URL}. Verifique se o servidor está rodando.`,
      0
    );
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const obj = (data && typeof data === 'object' ? data : {}) as {
      erro?: string;
      mensagem?: string;
      detalhes?: CampoErro[];
    };
    const msg = obj.erro || obj.mensagem || `Erro ${response.status} na requisição.`;
    throw new ApiError(msg, response.status, obj.detalhes);
  }

  return data as T;
}
