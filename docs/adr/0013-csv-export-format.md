# ADR-0013: CSV-Export im Backend mit Excel-kompatiblem Format

- **Status:** Ersetzt durch [ADR-0017](0017-csv-export-format-mit-jira-spalte.md)
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Die Daten sollen archiviert und bei Nachfragen als Nachweis vorgelegt werden. Toni öffnet CSV-Dateien in Excel mit deutschem Format.

## Entscheidung

Das Backend erzeugt die CSV-Datei (`GET /api/export.csv?from=&to=`), Web und App laden sie herunter. Format: UTF-8 mit BOM, Semikolon als Trennzeichen, Spalten `Startzeit;Endzeit;Dauer;Kategorie;Titel`, Dauer in Dezimalstunden mit Komma (`7,5`). Urlaub, Krankheit und Feiertage erscheinen als eigene Zeilen.

## Betrachtete Alternativen

- Export in der App erzeugen: offline möglich, aber eine zweite Implementierung.
- Komma als Trennzeichen: Excel in deutscher Einstellung trennt die Spalten nicht.

## Konsequenzen

- Eine Implementierung, die Formatierung liegt in `shared`.
- Export setzt eine Verbindung zum Backend voraus.
