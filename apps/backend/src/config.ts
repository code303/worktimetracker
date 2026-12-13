// Configuration from environment variables; there are no secrets in here (ADR-0020).

export type TrustProxy = boolean | string | ((address: string, hop: number) => boolean);

export interface Config {
  databasePath: string;
  /** Directory for daily backups; null disables them. */
  backupDir: string | null;
  /** Directory with the web build (index.html, assets/); null serves the API only. */
  webDir: string | null;
  port: number;
  host: string;
  /** Fastify trustProxy: true, a hop count or a list of proxy addresses. */
  trustProxy: TrustProxy;
  cookieSecure: boolean;
}

export function parseTrustProxy(value: string | undefined): TrustProxy {
  if (value === undefined || value === '' || value === 'false') return false;
  if (value === 'true') return true;
  if (/^\d+$/.test(value)) {
    const hops = Number(value);
    return (_address, hop) => hop < hops;
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    databasePath: env.DATABASE_PATH ?? './data/wtt.sqlite',
    backupDir: env.BACKUP_DIR || null,
    webDir: env.WEB_DIR || null,
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '127.0.0.1',
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    cookieSecure: env.COOKIE_SECURE !== 'false',
  };
}
