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
  webDir: config.webDir,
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

// docker stop sends SIGTERM; as PID 1 Node would otherwise ignore it and be killed after 10 s.
// Closing the database checkpoints the WAL, so the file alone is complete afterwards.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    app.log.info(`${signal} empfangen, Server wird beendet`);
    void app
      .close()
      .then(() => db.$client.close())
      .then(
        () => process.exit(0),
        (error: unknown) => {
          app.log.error(error);
          process.exit(1);
        },
      );
  });
}

try {
  await app.listen({ port: config.port, host: config.host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
