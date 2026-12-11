import { buildApp } from './app';
import { scheduleBackups } from './backup';
import { loadConfig } from './config';
import { openDatabase } from './db/client';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = await buildApp({
  db,
  cookieSecure: config.cookieSecure,
  trustProxy: config.trustProxy,
});

if (config.backupDir) {
  const stop = scheduleBackups(db.$client, config.backupDir, () => new Date(), {
    info: (msg) => app.log.info(msg),
    error: (err, msg) => app.log.error(err, msg),
  });
  app.addHook('onClose', () => stop());
} else {
  app.log.warn('BACKUP_DIR ist nicht gesetzt: keine automatischen Backups');
}

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
