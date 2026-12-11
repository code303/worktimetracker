import type { Db } from './db/client';

/** Dependencies shared by all routes; `now` is injectable for tests. */
export interface AppContext {
  db: Db;
  now: () => Date;
  cookieSecure: boolean;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Route is reachable without a session. */
    public?: boolean;
  }
}
