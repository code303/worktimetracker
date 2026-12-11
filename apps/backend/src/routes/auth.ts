// Login and logout (UC-17, ADR-0009).

import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { clearSessionCookie, requireSession, setSessionCookie } from '../auth/plugin';
import { verifyPassword } from '../auth/password';
import { createSession, deleteSession } from '../auth/sessions';
import type { AppContext } from '../context';
import { users } from '../db/schema';
import { HttpError, parse } from '../errors';

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(1000),
  client: z.enum(['web', 'app']),
});

// A valid hash of a random password, so unknown users cost the same time as wrong passwords.
const DUMMY_HASH =
  'scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export function authRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post(
    '/api/auth/login',
    {
      config: {
        public: true,
        rateLimit: {
          max: 10,
          timeWindow: '15 minutes',
          errorResponseBuilder: () =>
            new HttpError(
              429,
              'rate_limited',
              'Zu viele Anmeldeversuche. Bitte später erneut versuchen.',
            ),
        },
      },
    },
    async (request, reply) => {
      const input = parse(loginSchema, request.body);
      const user = ctx.db
        .select()
        .from(users)
        .where(eq(users.username, input.username.trim()))
        .get();
      const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !valid) {
        throw new HttpError(401, 'invalid_credentials', 'Benutzername oder Passwort falsch');
      }
      const token = createSession(ctx.db, user.id, input.client, ctx.now());
      if (input.client === 'web') {
        setSessionCookie(reply, ctx, token);
        return { username: user.username };
      }
      return { username: user.username, token };
    },
  );

  app.post('/api/auth/logout', (request, reply) => {
    deleteSession(ctx.db, requireSession(request.session).tokenHash);
    clearSessionCookie(reply, ctx);
    return reply.status(204).send();
  });

  app.get('/api/auth/me', (request) => ({ username: requireSession(request.session).username }));
}
