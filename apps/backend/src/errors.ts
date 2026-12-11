import type { FastifyError, FastifyInstance } from 'fastify';
import type { z } from 'zod';

/** An error with an HTTP status, a stable code and a German message for the UI. */
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const notFound = (): HttpError => new HttpError(404, 'not_found', 'Nicht gefunden');

/** Validates input with a zod schema; throws 400 with the issues on failure. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, 'invalid_input', 'Ungültige Eingabe', {
      issues: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  return result.data;
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | HttpError, request, reply) => {
    if (error instanceof HttpError) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: error.code, message: error.message, ...error.details } });
    }
    const status = error.statusCode ?? 500;
    if (status >= 500) {
      request.log.error(error);
      return reply.status(500).send({ error: { code: 'internal', message: 'Interner Fehler' } });
    }
    return reply
      .status(status)
      .send({ error: { code: error.code ?? 'bad_request', message: error.message } });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: 'not_found', message: 'Nicht gefunden' } }),
  );
}
