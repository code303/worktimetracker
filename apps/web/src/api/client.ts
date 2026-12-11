// Thin fetch wrapper: JSON in and out, session cookie sent automatically (same origin).

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string } & Record<string, unknown>;
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network', 'Keine Verbindung zum Server');
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => ({}))) as unknown;
  if (!response.ok) {
    const {
      code = 'error',
      message = `Fehler ${response.status}`,
      ...details
    } = (data as ErrorBody).error ?? {};
    throw new ApiError(response.status, code, message, details);
  }
  return data as T;
}
