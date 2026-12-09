# ADR-0002: TypeScript-Monorepo mit gemeinsamem Paket `shared`

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

App, Web und Backend teilen Datenmodelle und Rechenregeln (Arbeitszeit, Soll, Feiertage, CSV). Die App muss offline dieselben Ergebnisse berechnen wie der Server. Toni beherrscht TypeScript, Node.js und React.

## Entscheidung

Alle Teile werden in TypeScript geschrieben und liegen in einem Monorepo auf GitHub mit pnpm-Workspaces: `packages/shared`, `apps/backend`, `apps/web`, `apps/android`. Fachlogik und Schemas (zod) liegen ausschließlich in `shared`.

## Betrachtete Alternativen

- Getrennte Repositories: Typen und Logik müssten kopiert oder als Paket veröffentlicht werden.
- Unterschiedliche Sprachen je Teil (z. B. Kotlin für Android): Logik doppelt, Toni kann nicht alles selbst prüfen.

## Konsequenzen

- Eine Änderung an einer Rechenregel wirkt sofort überall und wird einmal getestet.
- Das Monorepo-Werkzeug (pnpm, Metro-Konfiguration für Expo) braucht anfangs etwas Einrichtung.
- Toni legt das Repository selbst an.
