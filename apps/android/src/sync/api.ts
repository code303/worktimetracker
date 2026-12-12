// HTTP client for the backend: bearer token from the login (client "app", ADR-0009).

import { syncResponseSchema, type SyncRequest, type SyncResponse } from '@wtt/shared';

export type ApiFailure = 'offline' | 'unauthorized' | 'server';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiFailure,
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export interface Connection {
  /** Base URL without trailing slash, e.g. https://example.duckdns.org */
  baseUrl: string;
  token: string | null;
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface Api {
  login(username: string, password: string): Promise<{ username: string; token: string }>;
  logout(): Promise<void>;
  sync(request: SyncRequest): Promise<SyncResponse>;
  /** Text of the CSV export for the range (UC-14). */
  exportCsv(from: string, to: string): Promise<string>;
}

/** Trims and validates a server address; http is only accepted when `allowHttp` is set (debug builds). */
export function normalizeBaseUrl(input: string, allowHttp: boolean): string | null {
  const url = input.trim().replace(/\/+$/, '');
  const ok = /^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(url);
  const http = /^http:\/\/[^\s/]+(\/[^\s]*)?$/.test(url);
  return ok || (allowHttp && http) ? url : null;
}

export function createApi(connection: () => Connection, fetchFn: FetchFn, timeoutMs = 15_000): Api {
  async function call(method: string, path: string, body?: unknown): Promise<Response> {
    const { baseUrl, token } = connection();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new ApiError('offline', 'Keine Verbindung zum Server');
    } finally {
      clearTimeout(timer);
    }
    if (response.ok) return response;
    let message = `Serverfehler (${response.status})`;
    try {
      const data = (await response.json()) as { error?: { message?: string } };
      if (data.error?.message) message = data.error.message;
    } catch {
      // Body was not JSON; keep the generic message.
    }
    if (response.status === 401) {
      throw new ApiError(
        'unauthorized',
        path.startsWith('/api/auth/login') ? message : 'Bitte neu anmelden',
        401,
      );
    }
    throw new ApiError('server', message, response.status);
  }

  return {
    async login(username, password) {
      const response = await call('POST', '/api/auth/login', { username, password, client: 'app' });
      return (await response.json()) as { username: string; token: string };
    },
    async logout() {
      await call('POST', '/api/auth/logout');
    },
    async sync(request) {
      const response = await call('POST', '/api/sync', request);
      const parsed = syncResponseSchema.safeParse(await response.json());
      if (!parsed.success) throw new ApiError('server', 'Unerwartete Antwort vom Server');
      return parsed.data;
    },
    async exportCsv(from, to) {
      const response = await call('GET', `/api/export.csv?from=${from}&to=${to}`);
      return response.text();
    },
  };
}
