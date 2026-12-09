# ADR-0005: Backend mit Node.js und Fastify

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Das Backend stellt REST-API, Synchronisation, Report und CSV-Export bereit und läuft auf einem Raspberry Pi 5. Toni beherrscht Node.js und TypeScript.

## Entscheidung

Das Backend wird mit Node.js (aktuelles LTS, Stand Dezember 2026: 26) und Fastify umgesetzt. Eingaben werden mit den zod-Schemas aus `shared` validiert.

## Betrachtete Alternativen

- Express: verbreitet, aber ohne eingebaute Schema-Validierung und langsamer.
- NestJS: viel Struktur und Abhängigkeiten für einen kleinen Dienst.
- Backend in Kotlin, Go o. ä.: widerspricht ADR-0002.

## Konsequenzen

- Geringer Ressourcenbedarf, gut auf ARM64 lauffähig.
- Fastify-Plugins für Cookies, Rate Limit und statische Dateien decken die Anforderungen ab.
