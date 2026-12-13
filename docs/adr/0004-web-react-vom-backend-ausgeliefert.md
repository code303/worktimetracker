# ADR-0004: Web-Frontend mit React, nur online, vom Backend ausgeliefert

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni
- **Ergänzt durch:** [ADR-0023](0023-produktions-build-und-backup-abholung.md) (Auslieferung über `@fastify/static`)

## Kontext

Neben der App ist ein Browserzugriff gefordert. Offline-Fähigkeit wird im Web nicht benötigt. Der Betrieb soll auf dem Raspberry Pi möglichst einfach sein.

## Entscheidung

Das Web-Frontend ist eine React-Single-Page-App (Vite, TanStack Query). Es arbeitet nur online direkt gegen die REST-API. Der Produktions-Build wird vom Backend als statische Dateien unter derselben Adresse ausgeliefert.

## Betrachtete Alternativen

- Eigener Container oder Webserver für das Frontend: ein Dienst mehr zu betreiben, CORS nötig.
- Server-Side Rendering (z. B. Next.js): für eine Ein-Personen-App unnötig komplex.
- Offline-Web mit Service Worker: kein Bedarf, zusätzlicher Sync-Client.

## Konsequenzen

- Ein Container, eine Domain, keine CORS-Konfiguration, Login per httpOnly-Cookie.
- Frontend und Backend werden immer gemeinsam ausgerollt.
