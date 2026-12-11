// Command line: `create-user` creates the single user or sets a new password (ADR-0020).

import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { createOrResetUser, MIN_PASSWORD_LENGTH } from './auth/users';
import { loadConfig } from './config';
import { openDatabase } from './db/client';

/** Reads a line without echoing it. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    stdout.write(question);
    if (!stdin.isTTY) {
      reject(new Error('Passworteingabe braucht ein Terminal (docker compose exec -it …)'));
      return;
    }
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk: string): void => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') process.exit(130); // Ctrl+C
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on('data', onData);
  });
}

async function createUser(): Promise<void> {
  const rl = createInterface({ input: stdin, output: stdout });
  const username = (await rl.question('Benutzername: ')).trim();
  rl.close();
  const password = await askHidden(`Passwort (mindestens ${MIN_PASSWORD_LENGTH} Zeichen): `);
  const repeat = await askHidden('Passwort wiederholen: ');
  if (password !== repeat) throw new Error('Die Passwörter stimmen nicht überein');
  const db = openDatabase(loadConfig().databasePath);
  const result = await createOrResetUser(db, username, password);
  db.$client.close();
  stdout.write(
    result === 'created'
      ? `Benutzer „${username}“ angelegt.\n`
      : `Passwort für „${username}“ neu gesetzt; alle Sitzungen wurden beendet.\n`,
  );
}

const command = process.argv[2];
try {
  if (command === 'create-user') await createUser();
  else {
    stdout.write('Verwendung: cli create-user\n');
    process.exitCode = 1;
  }
} catch (error) {
  process.stderr.write(`Fehler: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
