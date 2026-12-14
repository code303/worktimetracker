# ADR-0023: Backend als esbuild-Bundle, Web über `@fastify/static`, Backup-Abholung per Nur-Lese-SFTP

- **Status:** Akzeptiert
- **Datum:** 14.12.2026
- **Entscheider:** Toni
- **Ergänzt:** [ADR-0004](0004-web-react-vom-backend-ausgeliefert.md), [ADR-0020](0020-betrieb-build-backup-benutzer.md)

## Kontext

Für den Container (Phase 5) muss das Backend ohne Entwicklungswerkzeuge laufen. `@wtt/shared` wird als TypeScript-Quelltext ohne Dateiendungen in den Importen veröffentlicht; Vite, Metro und `tsx` kommen damit zurecht, `node` allein nicht. Das Backend soll außerdem den Web-Build ausliefern (ADR-0004), und der Windows-PC soll die Backups mit einem Schlüssel abholen, der auf dem Pi nichts verändern kann (ADR-0020).

## Entscheidung

- **Backend-Build:** `esbuild` bündelt `src/server.ts` und `src/cli.ts` mit `@wtt/shared` und allen npm-Paketen nach `apps/backend/dist/`. Nur `better-sqlite3` bleibt extern. Es ist ein natives Modul, bringt fertige Binaries für `linux-arm64` und `linux-x64` mit und wird ins Image kopiert. Das Laufzeit-Image braucht damit weder `pnpm install` noch Compiler. `shared` bekommt keinen eigenen Build-Schritt. Den Migrationsordner sucht das Backend vom eigenen Modul aus aufwärts, damit Quelltext und Bundle denselben Code nutzen.
- **Web-Auslieferung:** `@fastify/static` liefert `apps/web/dist` aus, wenn `WEB_DIR` gesetzt ist. Die Dateien brauchen keine Sitzung, die API weiterhin. `index.html` wird nie zwischengespeichert, die Dateien unter `assets/` (Name mit Hash) ein Jahr. Eine Fallback-Route ist dank Hash-Routing nicht nötig.
- **Dateien:** `docker/Dockerfile` (Multi-Stage, ohne festes `--platform`, auf dem Pi also arm64) und `compose.yaml` in der Wurzel, damit `git pull && docker compose up -d --build` dort unverändert funktioniert. Datenbank im benannten Volume `data`, Backups als Bind-Mount auf das zweite Laufwerk (`BACKUP_PATH` in `.env`). Der Container läuft als Benutzer `node` (UID 1000).
- **Abholung:** `docker/pull-backups.ps1` nutzt das in Windows enthaltene `sftp`, listet die Backups und lädt nur fehlende Dateien. Auf dem Pi ist der Schlüssel in `authorized_keys` auf `restrict,command="/usr/lib/openssh/sftp-server -R"` beschränkt: nur SFTP, nur lesend, keine Shell.

## Betrachtete Alternativen

- **`tsc` mit Ausgabe für `shared` und Backend:** verlangt `.js`-Endungen in allen Importen von `shared` und einen zusätzlichen Build-Schritt, der auch Web und App beträfe.
- **`tsx` im Container:** Entwicklungswerkzeug in Produktion, langsamerer Start, TypeScript-Werkzeugkette im Image.
- **npm-Pakete extern lassen und im Image mit `pnpm install --prod --filter @wtt/backend` installieren:** Im Lockfile hat `drizzle-orm` seine optionalen Peers `expo-sqlite` und `react-native` aus der App aufgelöst. Außerdem installiert pnpm mit `--frozen-lockfile` trotz `--filter` den ganzen Workspace. Das Image wurde dadurch 1 GB groß, mit Expo und React Native darin. `pnpm deploy` und das isolierte Layout änderten daran nichts.
- **Eigener Datei-Handler statt `@fastify/static`:** spart eine Abhängigkeit, aber Pfadprüfung, Content-Types, ETags und Range-Anfragen müssten selbst gebaut und getestet werden.
- **`rsync`:** unter Windows nicht vorhanden. **`scp` mit vollem Shell-Zugang:** der Schlüssel liegt ohne Passphrase auf dem PC und könnte dann alles auf dem Pi.

## Konsequenzen

- Neue Abhängigkeiten: `@fastify/static` (Laufzeit), `esbuild` (Entwicklung; lag schon über `tsx` im Workspace).
- `pnpm build` baut Web und Backend wie im Container; die CI prüft das und baut das Image zusätzlich für amd64.
- Der Nur-Lese-Schlüssel kann trotzdem alle Dateien lesen, die der Pi-Benutzer lesen darf. Wer das enger will, legt einen eigenen Benutzer nur für die Abholung an.
- Die Build-Stufe installiert weiterhin alle Pakete des Workspaces, auch die der App. Der erste Build auf dem Pi dauert deshalb länger. Danach bleibt die Stufe im Cache, bis sich ein `package.json` oder der Lockfile ändert.
- Gebündelte Pakete laufen ohne ihre Ordnerstruktur. Ein Paket, das zur Laufzeit eigene Dateien nachlädt, fiele erst beim Start auf. Die CI startet deshalb den Container und wartet auf den Healthcheck.
- Bringt eine künftige Version von `better-sqlite3` kein Binary für die Plattform mit, muss die Build-Stufe Compiler installieren.
