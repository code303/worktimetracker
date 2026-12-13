// Bundles server and CLI for production (node dist/server.js, node dist/cli.js).
// @wtt/shared ships TypeScript sources and is bundled in; npm packages stay external and are
// installed in the image, because better-sqlite3 is a native module.

import { rmSync } from 'node:fs';
import { build } from 'esbuild';

rmSync('dist', { recursive: true, force: true });

await build({
  entryPoints: ['src/server.ts', 'src/cli.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  logLevel: 'info',
  plugins: [
    {
      name: 'external-packages',
      setup(b) {
        // Bare imports except the workspace package: node:*, fastify, better-sqlite3, …
        b.onResolve({ filter: /^[^./]/ }, (args) =>
          args.path === '@wtt/shared' || args.path.startsWith('@wtt/shared/')
            ? undefined
            : { path: args.path, external: true },
        );
      },
    },
  ],
});
