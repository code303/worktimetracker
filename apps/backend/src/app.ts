import Fastify, { type FastifyInstance } from 'fastify';
import { TIME_ZONE } from '@wtt/shared';

export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.get('/api/health', () => ({ status: 'ok', timeZone: TIME_ZONE }));

  return app;
}
