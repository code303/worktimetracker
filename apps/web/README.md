# Web-Frontend

React-Single-Page-App (Vite, TanStack Query) für den Browser, nur online (ADR-0004). Die Fachlogik (Summen, Feiertage, Zeitzonen) kommt aus `@wtt/shared`, die Daten aus dem Backend.

## Entwicklung

1. Backend starten: `pnpm --filter @wtt/backend dev` (Port 3000; vorher einmal `pnpm --filter @wtt/backend cli create-user`)
2. Frontend starten: `pnpm --filter @wtt/web dev` → http://localhost:5173

Vite leitet `/api` an das Backend weiter, das Sitzungs-Cookie funktioniert auf `localhost` auch ohne HTTPS. In Produktion liefert das Backend den Build (`pnpm --filter @wtt/web build`, Ordner `dist/`) selbst aus (Phase 5).

## Ansichten

Adressen über den Hash, damit der Server keine eigene Fallback-Route braucht:

| Adresse | Ansicht | UC |
|---|---|---|
| `#/tag/2026-12-09` (Start) | Live-Start/-Stopp, Tagessummen, Zeitkonto, Einträge, Abwesenheit des Tages | 01–09, 11 |
| `#/report/<tag\|woche\|monat>/<datum>` | Soll, Ist, Gutschriften, Differenz, Tage, Kategorien, Zeitkonto | 09, 12, 13 |
| `#/abwesenheiten` | Urlaub/Krank für einen Zeitraum, Liste des Jahres | 07 |
| `#/einstellungen` | Wochen-Soll ab Montag, Startdatum und Startsaldo, Erinnerungsschwellen | 10 |
| `#/export` | CSV für einen Monat oder Zeitraum | 14 |

Ohne Sitzung erscheint der Login (UC-17).

## Tests

`pnpm --filter @wtt/web test`: Komponententests mit Vitest, happy-dom und Testing Library gegen eine Fake-API (`src/test/fakeApi.ts`), die dieselben Regeln aus `@wtt/shared` nutzt wie das Backend.
