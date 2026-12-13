# Backend

Fastify-Server mit SQLite (Drizzle, better-sqlite3). Liefert die REST-API für Web und App, den Sync-Endpunkt und den CSV-Export und erstellt tägliche Backups. Die Fachlogik kommt aus `@wtt/shared`.

## Befehle

| Befehl | Zweck |
|---|---|
| `pnpm --filter @wtt/backend dev` | Server mit Neustart bei Änderungen (Port 3000) |
| `pnpm --filter @wtt/backend build` | Bündelt Server und CLI mit esbuild nach `dist/` (`@wtt/shared` eingebettet, npm-Pakete extern) |
| `pnpm --filter @wtt/backend start` | Gebündelten Server starten (`node dist/server.js`) |
| `pnpm --filter @wtt/backend cli create-user` | Benutzer anlegen oder Passwort neu setzen (interaktiv, beendet alle Sitzungen) |
| `pnpm --filter @wtt/backend db:generate` | Neue Migration aus `src/db/schema.ts` erzeugen (`drizzle/`) |
| `pnpm --filter @wtt/backend test` | Integrationstests mit In-Memory-Datenbank |

Migrationen werden beim Start automatisch angewendet.

## Umgebungsvariablen

| Variable | Standard | Bedeutung |
|---|---|---|
| `DATABASE_PATH` | `./data/wtt.sqlite` | SQLite-Datei |
| `BACKUP_DIR` | – | Verzeichnis für tägliche Backups (`wtt-JJJJ-MM-TT.sqlite`, die neuesten 30 bleiben). Ohne Wert keine Backups. |
| `WEB_DIR` | – | Web-Build (`apps/web/dist`), den der Server unter `/` ausliefert. Ohne Wert nur die API. |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | Adresse des Servers |
| `TRUST_PROXY` | `false` | `true`, Anzahl der Proxy-Hops oder Adressen des Reverse Proxys; nötig, damit das Login-Limit die echte IP sieht |
| `COOKIE_SECURE` | `true` | `false` nur für Tests über HTTP ohne localhost |

Passwörter stehen nie in Umgebungsvariablen (ADR-0020). Betrieb im Container: [docker/README.md](../../docker/README.md).

## API

Alle Routen unter `/api`, JSON in camelCase. Fehler: `{ "error": { "code": "…", "message": "…" } }` mit deutscher Meldung. Außer `GET /api/health` und `POST /api/auth/login` brauchen alle Routen eine Sitzung.

| Methode und Pfad | Zweck | UC |
|---|---|---|
| `POST /api/auth/login` `{ username, password, client: 'web' \| 'app' }` | Web: Cookie `wtt_session`; App: `token` im Body, danach `Authorization: Bearer …` | 17 |
| `POST /api/auth/logout`, `GET /api/auth/me` | Abmelden, angemeldeter Benutzer | 17 |
| `GET /api/entries?from&to` | Einträge nach Starttag (Berlin) | 11 |
| `GET /api/entries/running` | Laufender Eintrag oder `null`, auch wenn er an einem früheren Tag begann | 02, 11 |
| `GET /api/entries/recent?category=` | 5 zuletzt benutzte Titel/Jira-IDs | 01, 11 |
| `POST /api/entries/start` `{ category, title, jiraId }` | Live starten; ein laufender Eintrag endet nahtlos | 01 |
| `POST /api/entries/stop` | Laufenden Eintrag beenden | 02 |
| `POST /api/entries`, `PUT /api/entries/:id` | Anlegen, bearbeiten; `?resolve=true` nach Bestätigung | 04, 05 |
| `DELETE /api/entries/:id` | Löschen (Soft Delete) | 05 |
| `GET /api/absences?from&to`, `POST /api/absences`, `POST /api/absences/range`, `PUT`/`DELETE /api/absences/:id` | Urlaub und Krank | 07 |
| `GET`/`POST /api/target-hours`, `PUT`/`DELETE /api/target-hours/:id` | Soll-Historie (gültig ab Montag) | 10 |
| `GET`/`PUT /api/settings` | Startdatum und Startsaldo, Erinnerungsschwellen | 10, 19 |
| `GET /api/report?from&to` | Soll, Ist, Gutschriften, Differenz, Tage, Summen je Kategorie | 12, 13 |
| `GET /api/account` | Zeitkonto bis gestern und heute getrennt | 09 |
| `GET /api/export.csv?from&to` | CSV-Datei (ADR-0017) | 14 |
| `POST /api/sync` | Sync mit Server-Revision als Cursor (ADR-0018) | 15, 16 |

## Regeln im Detail

- **Überlappung beim Anlegen/Bearbeiten:** Antwort `409` mit `conflicts` und `proposal` (was gekürzt, geteilt oder gelöscht würde, ADR-0021). Wiederholt der Client die Anfrage mit `?resolve=true`, wird der Vorschlag angewendet.
- **Live-Start:** Ein laufender Eintrag wird ohne Rückfrage beendet. Ein abgeschlossener Eintrag, der nach jetzt beginnt, führt zu `409`.
- **Stopp in derselben Minute:** Der Eintrag hätte keine Dauer und wird gelöscht.
- **Abwesenheiten:** höchstens eine aktive pro Tag; erneutes Markieren ersetzt die bestehende.
- **Soll:** ein neuer Wert für denselben Montag ersetzt den alten.
- **Sitzungen:** Web 30 Tage, verlängert sich bei Nutzung; App bis zum Abmelden. Tokens werden nur als SHA-256-Hash gespeichert. Login höchstens 10 Versuche in 15 Minuten je IP.
- **Sync:** Eingehende Zeilen gewinnen, wenn ihr `updatedAt` neuer ist; danach löst der Server Überlappungen auf (ADR-0015) und meldet sie in `adjustedEntryIds`.
