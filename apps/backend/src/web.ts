// Serves the web build (ADR-0004): one container, one address for API and frontend.

import { existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance } from 'fastify';

/** Vite puts content-hashed files here; they never change under the same name. */
const ASSETS = `${sep}assets${sep}`;

export async function registerWeb(app: FastifyInstance, webDir: string): Promise<void> {
  const root = resolve(webDir);
  if (!existsSync(join(root, 'index.html'))) {
    throw new Error(`WEB_DIR enthält keine index.html: ${root}`);
  }
  await app.register(async (web) => {
    // The frontend itself needs no session; it asks for the login when /api answers 401.
    web.addHook('onRoute', (route) => {
      route.config = { ...route.config, public: true };
    });
    await web.register(fastifyStatic, {
      root,
      // Routes for the files present at start; the image never changes them at runtime.
      wildcard: false,
      dotfiles: 'deny',
      cacheControl: false,
      setHeaders: (reply, path) => {
        reply
          .header(
            'cache-control',
            path.includes(ASSETS) ? 'public, max-age=31536000, immutable' : 'no-cache',
          )
          .header('x-content-type-options', 'nosniff')
          .header('x-frame-options', 'DENY')
          .header('referrer-policy', 'same-origin');
      },
    });
  });
}
