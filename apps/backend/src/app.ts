import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { TIME_ZONE, toBerlinDate } from '@wtt/shared';
import { registerAuth } from './auth/plugin';
import type { TrustProxy } from './config';
import type { AppContext } from './context';
import type { Db } from './db/client';
import { registerErrorHandler } from './errors';
import { authRoutes } from './routes/auth';
import { entryRoutes } from './routes/entries';
import { recordRoutes } from './routes/records';
import { reportRoutes } from './routes/report';
import { syncRoutes } from './routes/sync';
import { ensureSettings } from './services/records';
import { registerWeb } from './web';

export interface AppOptions {
  db: Db;
  now?: () => Date;
  cookieSecure?: boolean;
  trustProxy?: TrustProxy;
  /** Directory with the web build; omitted in tests and during development (Vite serves it). */
  webDir?: string | null;
}

export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const ctx: AppContext = {
    db: options.db,
    now: options.now ?? (() => new Date()),
    cookieSecure: options.cookieSecure ?? true,
  };
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    trustProxy: options.trustProxy ?? false,
  });

  // JSON only: no text/plain bodies, which browsers may send cross-site without a preflight.
  app.removeContentTypeParser('text/plain');
  registerErrorHandler(app);
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  registerAuth(app, ctx);

  const now = ctx.now();
  ensureSettings(ctx.db, toBerlinDate(now), now.toISOString());

  app.get('/api/health', { config: { public: true } }, () => ({
    status: 'ok',
    timeZone: TIME_ZONE,
  }));
  authRoutes(app, ctx);
  entryRoutes(app, ctx);
  recordRoutes(app, ctx);
  reportRoutes(app, ctx);
  syncRoutes(app, ctx);
  if (options.webDir) await registerWeb(app, options.webDir);

  return app;
}
