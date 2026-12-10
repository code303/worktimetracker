# ADR-0017: CSV-Export im Backend mit Excel-kompatiblem Format und Jira-Spalte

- **Status:** Akzeptiert
- **Datum:** 10.12.2026
- **Entscheider:** Toni
- **Ersetzt:** ADR-0013

## Kontext

Die Daten sollen archiviert und bei Nachfragen als Nachweis vorgelegt werden; Toni öffnet CSV-Dateien in Excel mit deutschem Format. Die Zeit pro Jira-Ticket soll auswertbar sein, was mit der Jira-ID nur im Titel schwer ist. Laut PRD muss der Export mit den Report-Summen übereinstimmen.

## Entscheidung

Das Backend erzeugt die CSV-Datei (`GET /api/export.csv?from=&to=`), Web und App laden sie herunter. Format:

- UTF-8 mit BOM, Semikolon als Trennzeichen
- Spalten `Startzeit;Endzeit;Dauer;Kategorie;Titel;Jira-ID` (Jira-ID leer, wenn nicht gesetzt)
- Dauer = Ende minus Beginn in Dezimalstunden mit Komma und 2 Nachkommastellen (`7,50`)
- Urlaub, Krankheit und Feiertage als eigene Zeilen mit der gutgeschriebenen Dauer (ADR-0016)

## Betrachtete Alternativen

- Jira-ID nur im Titel (ADR-0013): Auswertung pro Ticket in Excel nur über Textfunktionen.
- Export in der App erzeugen: offline möglich, aber eine zweite Implementierung.
- Komma als Trennzeichen: Excel in deutscher Einstellung trennt die Spalten nicht.

## Konsequenzen

- Eine Implementierung, die Formatierung liegt in `shared`.
- Da sich Einträge nie überlappen (ADR-0015), ergibt die Summe der Zeilen ohne Pause die Report-Summe; Abweichungen entstehen nur durch die Rundung auf 2 Nachkommastellen je Zeile.
- Export setzt eine Verbindung zum Backend voraus.
