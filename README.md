# WorkTimeTracker

Persönliche Arbeitszeiterfassung: Android-App (offline-fähig), Web-Interface und Backend auf einem Raspberry Pi 5. Details in [docs/prd/prd.md](docs/prd/prd.md) und [docs/plans/umsetzungsplan.md](docs/plans/umsetzungsplan.md).

## Aufbau

| Pfad | Inhalt |
|---|---|
| `packages/shared` | Fachlogik und zod-Schemas, von allen Teilen genutzt |
| `apps/backend` | Fastify-API |
| `apps/web` | React-Web-Frontend (Vite) |
| `apps/android` | Android-App (Expo) |
| `docker/`, `compose.yaml` | Betrieb auf dem Raspberry Pi, Backups ([Anleitung](docker/README.md)) |

## Voraussetzungen

- Node.js 26 (siehe `.nvmrc`), mindestens 22.13
- pnpm 12 (`npm install -g pnpm@12`)

## Befehle

```sh
pnpm install
pnpm dev         # Backend (Port 3000) und Web (Vite) parallel
pnpm lint        # ESLint und Prettier-Prüfung
pnpm format      # Prettier anwenden
pnpm typecheck
pnpm test
pnpm build       # Web-Build und Backend-Bundle wie im Container
pnpm --filter @wtt/android start   # Expo-Entwicklungsserver für die App
```
