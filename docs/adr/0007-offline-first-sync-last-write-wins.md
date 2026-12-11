# ADR-0007: Offline-first-App mit Synchronisation nach „Last Write Wins“

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni
- **Ergänzt durch:** [ADR-0015](0015-keine-ueberlappungen.md) (Auflösung von Überlappungen beim Sync), [ADR-0018](0018-sync-cursor-und-ausloeser.md) (Sync-Cursor, Umfang und Auslöser)

## Kontext

Die App muss ohne Internet voll nutzbar sein und sich danach mit dem Backend abgleichen. Dieselben Daten können im Web geändert werden. Konflikte sind selten, da es nur einen Nutzer gibt.

## Entscheidung

Die App liest und schreibt immer in ihre lokale Datenbank. IDs sind UUIDs, die der Client erzeugt. Jeder Datensatz hat `updated_at`; Löschen setzt `deleted_at` (Soft Delete). Ein Endpunkt `POST /api/sync` nimmt lokale Änderungen an und liefert alle Server-Änderungen seit dem letzten Abgleich. Bei Konflikten gewinnt die zuletzt gespeicherte Änderung.

## Betrachtete Alternativen

- Online-only-App mit Cache: erfüllt die Offline-Anforderung nicht.
- CRDTs oder Sync-Frameworks (z. B. PowerSync, ElectricSQL): mächtig, aber zusätzliche Dienste und Komplexität.
- Manuelle Konfliktauflösung durch den Nutzer: unnötig bei einem Nutzer.

## Konsequenzen

- Einfaches, gut testbares Protokoll.
- Bei gleichzeitiger Änderung desselben Eintrags auf zwei Geräten geht die ältere Änderung verloren (akzeptiert).
- Korrekte Uhrzeit auf dem Handy ist Voraussetzung; der Server sendet seine Zeit mit, damit Abweichungen erkannt werden.
- Gelöschte Datensätze bleiben als Soft Delete erhalten.
