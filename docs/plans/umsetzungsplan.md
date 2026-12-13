# WorkTimeTracker – Umsetzungsplan mit Claude Code

_Stand: 11.12.2026 · Status: abgestimmt_
_Grundlage: [use-cases.md](../use-cases.md) (UC-01 bis UC-19)_

## 1. Leitentscheidungen

| Thema | Entscheidung |
|---|---|
| Sprache überall | TypeScript |
| Repository | Ein Monorepo auf GitHub, legt Toni selbst an; pnpm-Workspaces |
| Backend | Node.js (aktuelles LTS, derzeit 26) + Fastify, SQLite als eine Datei |
| Web-Frontend | React (Vite), nur online, vom Backend mit ausgeliefert (ein Container, eine Adresse) |
| Android-App | React Native mit Expo (aktuelles SDK, derzeit 58), APK lokal mit Android Studio/SDK gebaut, kein Expo-Cloud-Dienst, Sideloading |
| Hosting | Docker-Container auf dem Raspberry Pi 5 (arm64), hinter dem vorhandenen Reverse Proxy (TLS dort), DuckDNS |
| Arbeitsweise | Claude Code lokal im Terminal, jede Phase als Branch + Pull Request, Toni prüft und merged |

## 2. Architektur

```
worktimetracker/
├── CLAUDE.md                 Regeln und Kontext für Claude Code
├── docs/
│   ├── prd/prd.md            Produktanforderungen (PRD)
│   ├── use-cases.md          Use Cases UC-01 bis UC-19
│   ├── plans/umsetzungsplan.md  Architektur und Phasen (dieses Dokument)
│   └── adr/                  Architekturentscheidungen (ADRs)
├── packages/
│   └── shared/               Gemeinsamer Kern, ohne Abhängigkeit zu UI oder DB
│       ├── schemas           zod-Schemas: Eintrag, Abwesenheit, Einstellungen, API-Typen
│       ├── zeit              Berechnung Ist/Soll/Saldo, Pausen ausklammern
│       ├── feiertage         Gesetzliche Feiertage Sachsen + 24.12./31.12. als halbe Tage
│       └── csv               CSV-Format (Semikolon, Jira-ID-Spalte, Dauer „7,50“)
├── apps/
│   ├── backend/              Fastify, Drizzle ORM, better-sqlite3
│   ├── web/                  Vite + React + TanStack Query
│   └── android/              Expo, expo-sqlite, expo-notifications, expo-secure-store
├── compose.yaml              Dienst für den Pi (docker compose up -d --build in der Wurzel)
├── docker/                   Dockerfile (multi-stage, arm64, auf dem Pi gebaut), Anleitung, Backup-Abholung
└── .github/workflows/ci.yml  Lint, Typecheck, Tests
```

**Warum ein `shared`-Paket:** Die App muss offline Summen, Soll/Ist und Feiertage selbst berechnen (UC-09, UC-15). Liegt die Logik einmal in `shared`, rechnen App, Web und Backend garantiert gleich, und sie lässt sich mit Unit-Tests absichern.

### Datenmodell (SQLite)

| Tabelle | Felder (Auszug) |
|---|---|
| `entries` | `id` (UUID, vom Client erzeugt), `start`, `end` (null = läuft), `category` (organisation, arbeit, meeting, pause), `title`, `jira_id`, `updated_at`, `deleted_at`, `server_rev` |
| `absences` | `id`, `date`, `type` (urlaub, krank), `half_day`, `updated_at`, `deleted_at`, `server_rev` |
| `target_hours` | `id`, `valid_from` (immer ein Montag), `weekly_target_minutes` (2400 = 40 h, Vielfaches von 10, ADR-0021), `updated_at`, `deleted_at`, `server_rev`; Soll-Historie, es gilt der jüngste Eintrag mit `valid_from` ≤ Tag |
| `settings` | `balance_start_date`, `balance_start_minutes` (Startsaldo), `reminder_after_hours` (10), `reminder_at_time` (19:00), `updated_at`, `server_rev`; ein Datensatz |
| `users` / `sessions` | ein Benutzer, Passwort-Hash (scrypt), Sitzungstokens; später Passkeys. Nur im Backend, nicht synchronisiert |

Zeiten werden minutengenau als UTC gespeichert und in Europe/Berlin angezeigt und berechnet. Ein Eintrag über Mitternacht zählt zum Starttag. `jira_id` ist optional. Einträge überlappen sich nie (ADR-0015); Backend und App prüfen das beim Speichern. Rechenregeln für Soll und Gutschriften: ADR-0016, ADR-0019 und ADR-0021 (Gutschrift je Tag höchstens ein Tagessoll, Zeitkonto bis gestern, heute getrennt).

### Synchronisation (UC-15, UC-16)

- Die App arbeitet immer gegen ihre lokale SQLite-Datenbank, auch online. Das macht die Bedienung schnell und offline identisch.
- Jede Änderung bekommt `updated_at`; Löschen setzt `deleted_at` (Soft Delete), damit Löschungen synchronisiert werden.
- `POST /api/sync` mit `{ since, changes[] }`: Server übernimmt Änderungen und gibt alle Zeilen mit `server_rev > since` zurück, dazu den neuen Cursor und die Server-Uhrzeit (ADR-0018).
- `server_rev` ist ein fortlaufender Zähler des Servers; jede Speicherung (Web, Sync, automatische Auflösung) erhöht ihn. Die Handyuhr spielt für den Cursor keine Rolle.
- Synchronisiert werden `entries`, `absences`, `target_hours` und `settings`.
- Konfliktregel: die zuletzt gespeicherte Änderung (`updated_at`) gewinnt.
- Danach löst der Server Überlappungen auf (ADR-0015): Ein zweiter laufender Eintrag beendet den früher gestarteten; überlappende Einträge werden gekürzt, umschließende geteilt. Die Antwort enthält die betroffenen Einträge, damit die App einen Hinweis zeigt.
- Auslöser: Öffnen der App (Start und Rückkehr in den Vordergrund), Sync-Knopf, Anmelden. Kein Sync nach jeder Änderung, kein Hintergrund-Sync. Die App zeigt die Zahl nicht synchronisierter Änderungen.
- Abmelden in der App synchronisiert vorher; schlägt das fehl, warnt die App vor dem Verlust lokaler Änderungen.
- Das Web-Frontend arbeitet online direkt gegen die REST-API.

### Erinnerung „Du hast vergessen zu stoppen“ (UC-19)

Beim Start eines Eintrags plant die App lokale Benachrichtigungen (nach 10 h und um 19:00 Uhr), beim Stopp werden sie gelöscht. Startet ein Eintrag erst nach der Uhrzeitschwelle, wird nur die Erinnerung nach 10 h geplant. Das gilt für alle Kategorien, auch Pausen. Aktionen: „Jetzt stoppen“ und „Endzeit wählen“ (Vorschlag = Zeitpunkt der Erinnerung). Es braucht keinen Push-Server, und es funktioniert offline. Ein im Web gestarteter Eintrag wird erst nach dem nächsten Sync erinnert.

### Anmeldung (UC-17, UC-18)

- Web: Login mit Passwort, Sitzung als httpOnly-Cookie.
- App: Login einmalig, langlebiges Token in `expo-secure-store`.
- Passkeys später über WebAuthn (z. B. SimpleWebAuthn); das Sitzungsmodell wird so gebaut, dass eine zweite Login-Methode nur ergänzt werden muss.
- Login-Versuche begrenzen (Rate Limit), da der Dienst aus dem Internet erreichbar ist.
- Der einzige Benutzer wird per CLI-Befehl im Container angelegt; derselbe Befehl setzt das Passwort neu (ADR-0020). Keine Setup-Seite, kein Passwort in Umgebungsvariablen.

## 3. Phasen

Jede Phase ist ein eigener Branch und Pull Request. Am Anfang jeder Phase Claude Code im Plan-Modus starten (Shift+Tab), den Plan prüfen, dann umsetzen lassen.

### Phase 0 – Repository und Grundlagen ✅
_Erledigt mit PR #3 (11.12.2026)._
- GitHub-Repo anlegen, lokal klonen, `docs/prd/prd.md`, `docs/use-cases.md`, die ADRs als `docs/adr/` und diesen Plan als `docs/plans/umsetzungsplan.md` ablegen.
- `CLAUDE.md` anlegen (siehe Abschnitt 4).
- **Prompt:** „Lies docs/prd/prd.md, docs/use-cases.md und docs/plans/umsetzungsplan.md. Richte das pnpm-Monorepo mit packages/shared, apps/backend, apps/web und apps/android ein, mit TypeScript strict, ESLint, Prettier, Vitest und einer GitHub-Actions-CI für Lint, Typecheck und Tests. Noch keine Fachlogik.“
- **Fertig, wenn:** `pnpm lint && pnpm typecheck && pnpm test` grün, CI läuft.

### Phase 1 – Fachlogik in `shared` ✅
_Umgesetzt mit PR #5 (11.12.2026); Detailentscheidungen in ADR-0021._
- zod-Schemas, Berechnung Ist/Soll/Saldo, Feiertage Sachsen (inkl. Buß- und Bettag, Reformationstag, 24./31.12. als halbe Tage), CSV-Erzeugung.
- **Prompt:** „Implementiere in packages/shared die Fachlogik laut docs/plans/umsetzungsplan.md Abschnitt 2 mit vollständigen Unit-Tests: Feiertage Sachsen 2025–2030 gegen eine feste Liste prüfen, Wochen mit Feiertag, halbe Tage, Soll-Wechsel ab Montag, Tagessoll bei Teilzeit, Gutschrift höchstens ein Tagessoll (Urlaub an Feiertag, Wochenende, 24./31.12.), Arbeit am Wochenende, Zeitkonto ab Startdatum bis gestern, Überlappungsprüfung, Kürzen und Teilen beim Sync, Einträge über Mitternacht, CSV-Format mit Semikolon, Jira-ID-Spalte, Zeitstempel ‚09.12.2026 08:00‘ und Dauer ‚7,50‘.“
- **Fertig, wenn:** Testabdeckung der Rechenlogik nahe 100 %.

### Phase 2 – Backend ✅
_Umgesetzt mit PR #6 (12.12.2026); Endpunkte, Umgebungsvariablen und Detailregeln in `apps/backend/README.md`._
- Drizzle-Schema und Migrationen, Login, CLI-Befehl `create-user`, CRUD für Einträge, Abwesenheiten, Soll-Historie und Einstellungen, `/api/sync` mit Server-Revision, `/api/report`, `/api/export.csv?from=&to=`, tägliches Backup mit `VACUUM INTO`.
- **Prompt:** „Baue apps/backend laut docs/plans/umsetzungsplan.md: Fastify, Drizzle mit better-sqlite3, Passwort-Login mit Rate Limit, CLI zum Anlegen des Benutzers, REST-API für UC-01 bis UC-14, den Sync-Endpunkt mit server_rev-Cursor (ADR-0018) und das tägliche Backup (ADR-0020). Validierung mit den zod-Schemas aus shared. Integrationstests mit einer In-Memory-Datenbank.“
- **Fertig, wenn:** Alle Endpunkte getestet, Sync-Tests mit falsch gehender Client-Uhr grün, CSV öffnet korrekt in Excel.

### Phase 3 – Web-Frontend ✅
_Umgesetzt mit PR #7 (12.12.2026); Ansichten und Entwicklung in `apps/web/README.md`._
- Login, Tagesansicht mit Start/Stopp und zuletzt benutzten Titeln je Kategorie, manuelle Einträge, Urlaub/Krank, Report (Tag/Woche/Monat mit Soll/Ist), Einstellungen, Export.
- **Prompt:** „Baue apps/web für UC-01 bis UC-14 und UC-17. Schlichtes, responsives Layout. Die Tagesansicht ist die Startseite.“
- **Fertig, wenn:** Ein kompletter Arbeitstag lässt sich im Browser erfassen und exportieren.

### Phase 4 – Android-App ✅
_Umgesetzt mit PR #8 (12.12.2026); Entwicklung, Emulator und Release-Build in `apps/android/README.md`._
- Expo-Projekt, lokale DB, Tagesansicht als Startbildschirm mit großem Start/Stopp und Titel-Vorschlägen, Sync beim Öffnen und per Knopf mit Anzeige offener Änderungen, Erinnerung, Export (Datei vom Backend laden und teilen).
- **Prompt:** „Baue apps/android mit Expo laut docs/plans/umsetzungsplan.md. Offline-first mit expo-sqlite, Sync gegen /api/sync beim Öffnen und per Knopf (ADR-0018), lokale Erinnerungen für UC-19. Die Live-Erfassung muss mit höchstens zwei Taps möglich sein.“
- APK lokal bauen: `npx expo prebuild --platform android`, dann `./gradlew assembleRelease` im Ordner `android/` (Android Studio bzw. Android SDK und JDK nötig). Eigenen Signaturschlüssel (Keystore) einmalig erzeugen und sicher aufbewahren, sonst lassen sich Updates nicht über die alte App installieren.
- APK per USB (`adb install`) oder Dateiübertragung aufs Handy laden.
- **Fertig, wenn:** Offline erfassen, wieder online gehen, Daten erscheinen im Web.

### Phase 5 – Betrieb auf dem Raspberry Pi
_Umgesetzt mit PR #9 (14.12.2026), Abnahme auf dem Pi offen; Anleitung in `docker/README.md`, Entscheidungen in ADR-0023._
- Ein Container: Backend liefert API und Web-Build aus. SQLite-Datei in einem Docker-Volume.
- Das Image wird direkt auf dem Pi gebaut: Repo klonen, `docker compose up -d --build`; Updates mit `git pull` und demselben Befehl (ADR-0020).
- Backup: Das Backend schreibt täglich per `VACUUM INTO` in ein zweites Volume auf einem anderen Laufwerk und behält 30 Stände.
- Externe Kopie: Eine geplante Aufgabe auf Tonis Windows-PC holt die Backups per SSH (`scp`/`rsync`) vom Pi ab. Kein Cloud-Speicher (N-06).
- Benutzer anlegen: `docker compose exec app node dist/cli.js create-user`.
- Eintrag im Reverse Proxy auf den Container-Port.
- **Prompt:** „Erstelle Dockerfile (multi-stage, linux/arm64, Build auf dem Pi) und docker-compose.yml für apps/backend inkl. Web-Build, mit Volume für die Datenbank, zweitem Volume für Backups, Healthcheck und einer Anleitung samt PowerShell-Skript für die geplante Abholung der Backups auf dem Windows-PC.“
- **Fertig, wenn:** Container läuft hinter dem Reverse Proxy, ein Backup wurde erzeugt, vom PC abgeholt und testweise wiederhergestellt.

### Phase 6 – Ausbaustufe
- Report nach Kategorie gruppieren (UC-13).
- Passkeys (UC-18).

## 4. Inhalt der `CLAUDE.md`

- Projektzweck in zwei Sätzen, Verweis auf `docs/prd/prd.md`, `docs/use-cases.md` und `docs/plans/umsetzungsplan.md`.
- Vor Architekturänderungen `docs/adr/` lesen; neue Grundsatzentscheidungen als neues ADR im selben PR.
- Befehle: `pnpm install`, `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck`.
- Regeln: Fachlogik nur in `packages/shared`; jede Rechenregel mit Test; Zeiten in UTC speichern, in Europe/Berlin rechnen; keine neuen Abhängigkeiten ohne Begründung im PR; UI-Texte auf Deutsch, Code und Kommentare auf Englisch.
- Arbeitsweise: pro Aufgabe ein Branch, kleiner PR mit Beschreibung und Bezug auf UC-Nummern.

## 5. Getroffene Entscheidungen

1. Toni legt das GitHub-Repo selbst an.
2. Das Web-Frontend funktioniert nur online; offline nur in der App.
3. Die APK wird lokal mit Android Studio gebaut, kein Expo-Cloud-Dienst (EAS).
4. Das Backend liefert das Web-Frontend mit aus.
5. Die App synchronisiert nur beim Öffnen und per Knopf (ADR-0018).
6. Backups bleiben auf eigener Hardware: zweites Laufwerk am Pi plus Abholung durch den Windows-PC (ADR-0020).

## 6. Vorbereitung auf Tonis Rechner

- Node.js (LTS) und pnpm
- Git und Zugang zum neuen GitHub-Repo
- Claude Code
- Android Studio (inkl. Android SDK, JDK) und ein Android-Gerät mit aktiviertem USB-Debugging bzw. ein Emulator
- Docker (zum lokalen Testen des Containers; auf dem Pi ohnehin vorhanden)
- SSH-Zugang vom PC auf den Pi (für die Abholung der Backups) und ein zweites Laufwerk am Pi
