// Bundles server and CLI for production (node dist/server.js, node dist/cli.js), including
// @wtt/shared (TypeScript sources) and all npm packages. Only better-sqlite3 stays external: it is a
// native module and is copied into the image as a whole (ADR-0023).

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
  external: ['better-sqlite3'],
  // Bundled CommonJS packages (fastify, pino, …) call require(); ESM output has none by default.
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  sourcemap: true,
  legalComments: 'linked',
  logLevel: 'info',
});
