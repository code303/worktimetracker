# ADR-0014: Bewusst nicht umgesetzt: Jira-Anbindung, Änderungshistorie, Mehrbenutzer

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Um den Umfang klein zu halten, wurden im Interview mehrere naheliegende Funktionen ausgeschlossen.

## Entscheidung

Folgendes wird nicht umgesetzt: (1) keine Jira-API-Anbindung, Jira-IDs sind reiner Text mit Vorschlägen aus den zuletzt benutzten Titeln; (2) keine Änderungshistorie von Einträgen; (3) kein Mehrbenutzerbetrieb, keine Rollen.

## Betrachtete Alternativen

- Jira-Integration: Ticket-Titel automatisch laden, aber Zugangsdaten, API-Änderungen und Online-Pflicht.
- Änderungshistorie für stärkere Nachweiskraft: mehr Speicher und Komplexität, laut Toni nicht nötig.
- Mehrbenutzerfähigkeit vorbereiten: kein Bedarf.

## Konsequenzen

- Einfacheres Datenmodell und weniger Code.
- Der Nachweis beruht auf den aktuellen Daten, nicht auf einer revisionssicheren Historie.
- Eine spätere Änderung dieser Punkte erfordert ein neues ADR.
