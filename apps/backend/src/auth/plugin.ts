// Authentication: session cookie (web) or bearer token (app) on every /api route not marked public.

import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AppContext } from '../context';
import { HttpError } from '../errors';
import { WEB_SESSION_DAYS, findSession, type SessionInfo } from './sessions';

export const SESSION_COOKIE = 'wtt_session';

declare module 'fastify' {
  interface FastifyRequest {
    session: SessionInfo | null;
  }
}

export function setSessionCookie(reply: FastifyReply, ctx: AppContext, token: string): void {
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: ctx.cookieSecure,
    path: '/api',
    maxAge: WEB_SESSION_DAYS * 86_400,
  });
}

export function clearSessionCookie(reply: FastifyReply, ctx: AppContext): void {
  reply.clearCookie(SESSION_COOKIE, { path: '/api', secure: ctx.cookieSecure, sameSite: 'strict' });
}

function readToken(authorization: string | undefined, cookie: string | undefined): string | null {
  const bearer = authorization?.match(/^Bearer (\S+)$/)?.[1];
  return bearer ?? cookie ?? null;
}

export function registerAuth(app: FastifyInstance, ctx: AppContext): void {
  app.decorateRequest('session', null);
  app.addHook('preHandler', async (request, reply) => {
    if (request.routeOptions.config.public) return;
    const token = readToken(request.headers.authorization, request.cookies[SESSION_COOKIE]);
    const session = token ? findSession(ctx.db, token, ctx.now()) : null;
    if (!session) throw new HttpError(401, 'unauthorized', 'Bitte anmelden');
    request.session = session;
    if (session.renewed && session.kind === 'web' && token) setSessionCookie(reply, ctx, token);
  });
}

/** The session of an authenticated request. */
export function requireSession(session: SessionInfo | null): SessionInfo {
  if (!session) throw new HttpError(401, 'unauthorized', 'Bitte anmelden');
  return session;
}
