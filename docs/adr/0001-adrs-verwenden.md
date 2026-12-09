# ADR-0001: Architekturentscheidungen als ADRs festhalten

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Das Projekt wird von einer Person mit Unterstützung von Claude Code umgesetzt. Entscheidungen müssen auch nach Monaten nachvollziehbar sein, und Claude Code braucht den Kontext, um nicht gegen frühere Entscheidungen zu arbeiten.

## Entscheidung

Wichtige Entscheidungen werden als Architecture Decision Records (ADR) in `docs/adr/` abgelegt, nummeriert und im Format Kontext, Entscheidung, Alternativen, Konsequenzen. Eine überholte Entscheidung wird nicht gelöscht, sondern auf „Ersetzt durch ADR-xxxx“ gesetzt.

## Betrachtete Alternativen

- Nur PRD und Plan pflegen: Begründungen gehen bei Änderungen verloren.
- Wiki außerhalb des Repos: nicht versioniert und für Claude Code nicht direkt lesbar.

## Konsequenzen

- `CLAUDE.md` verweist auf `docs/adr/`; Claude Code liest die ADRs vor größeren Änderungen.
- Neue Grundsatzentscheidungen erfordern ein neues ADR im selben Pull Request.
