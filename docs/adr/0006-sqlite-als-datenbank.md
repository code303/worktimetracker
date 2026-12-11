# ADR-0006: SQLite als einzige Datenbank

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni
- **Ergänzt durch:** [ADR-0020](0020-betrieb-build-backup-benutzer.md) (Image-Build, Backup, Benutzer anlegen)

## Kontext

Es gibt genau einen Nutzer und geringe Datenmengen. Die Datenbank soll einfach zu sichern sein und auf dem Pi wenig Ressourcen brauchen. Toni wünscht ausdrücklich SQLite mit einer Datei.

## Entscheidung

Das Backend speichert alle Daten in einer SQLite-Datei (Zugriff über Drizzle ORM und `better-sqlite3`, WAL-Modus). Die Datei liegt in einem Docker-Volume. Die App nutzt ebenfalls SQLite (`expo-sqlite`) mit kompatiblem Schema.

## Betrachtete Alternativen

- PostgreSQL: mehr Betriebsaufwand (eigener Container, Backups per Dump) ohne Nutzen bei einem Nutzer.
- Node.js-eigenes `node:sqlite`: weniger ausgereift im Zusammenspiel mit Drizzle; kann später geprüft werden.

## Konsequenzen

- Sicherung durch Kopie per `sqlite3 .backup`; Wiederherstellung durch Zurückkopieren.
- Nur ein schreibender Prozess, was bei einem Container unproblematisch ist.
- `better-sqlite3` ist ein natives Modul und muss im Docker-Build für arm64 gebaut werden.
