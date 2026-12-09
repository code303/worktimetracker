# WorkTimeTracker

Persönliche Arbeitszeiterfassung für genau eine Person: Android-App (offline-fähig) und Web-Interface, Backend auf einem Raspberry Pi 5 zu Hause. Ziel ist ein schneller Überblick über Ist, Soll und Zeitkonto sowie ein exportierbarer Nachweis als CSV.

## Dokumentation

- Anforderungen: `docs/prd/prd.md`
- Use Cases UC-01 bis UC-19: `docs/use-cases.md`
- Architektur und Phasen: `docs/plans/umsetzungsplan.md`
- Architekturentscheidungen: `docs/adr/` (Übersicht in `docs/adr/README.md`)

Vor Architekturänderungen die ADRs lesen und nicht gegen sie arbeiten. Neue Grundsatzentscheidungen werden als neues ADR im selben Pull Request festgehalten; überholte ADRs werden auf „Ersetzt durch ADR-xxxx“ gesetzt, nicht gelöscht.

## Befehle

Gelten, sobald das Monorepo eingerichtet ist (Phase 0):

- `pnpm install`
- `pnpm dev`
- `pnpm test`
- `pnpm lint`
- `pnpm typecheck`

## Regeln

- Fachlogik (Ist/Soll/Saldo, Feiertage, CSV-Format) und zod-Schemas liegen ausschließlich in `packages/shared`.
- Jede Rechenregel hat einen Unit-Test.
- Zeiten in UTC speichern, in Europe/Berlin rechnen und anzeigen. Ein Eintrag über Mitternacht zählt zum Starttag.
- Keine neuen Abhängigkeiten ohne Begründung im PR.
- UI-Texte auf Deutsch, Code und Kommentare auf Englisch.
- Bewusst nicht umsetzen: Jira-API, Änderungshistorie, Mehrbenutzerbetrieb (ADR-0014).

## Arbeitsweise

- Pro Aufgabe ein Branch und ein kleiner Pull Request mit Beschreibung und Bezug auf UC-Nummern.
- Toni prüft und merged; nicht selbst nach `main` mergen.
