# WorkTimeTracker – Use Cases

_Stand: 09.12.2026 · Status: Entwurf zur Abnahme_

## Ausgangsanforderungen

- App auf Android
- Web-Interface für Browserzugriff
- Export als CSV-Dateien
- Einfache Bedienung der mobilen App

## Rahmen

- **Einzelnutzer-App:** Die App wird ausschließlich von Toni genutzt. Kein Mehrbenutzer- oder Teambetrieb.
- **Eine Rolle:** Es gibt keine Rollen- oder Freigabelogik (keine Vorgesetzten, kein Admin).
- **Zweck:** Eigener Überblick über die Arbeitszeit sowie Archivierung für spätere Nachfragen, ggf. als Nachweis gegenüber dem Arbeitgeber.

## Fachliche Begriffe und Regeln

- **Eintrag:** Ein Zeitabschnitt mit Start, Ende, Kategorie, Titel und optional Jira-Ticket-ID.
- **Kategorien (fest):** Organisation, Arbeit, Meeting, Pause.
- **Pause:** Wird wie eine Aufgabe erfasst, zählt aber **nicht** zur Arbeitszeit.
- **Arbeitszeit (Ist):** Summe aller Einträge der Kategorien Organisation, Arbeit und Meeting.
- **Jira-Ticket-ID:** Kennung wie `PROJ-123`, reiner Text ohne Jira-Anbindung. Einträge der Kategorie Arbeit werden einem Ticket zugeordnet; der Titel soll möglichst die Jira-ID enthalten.
- **Soll-Arbeitszeit:** 40 Stunden pro Woche (8 h pro Arbeitstag Mo–Fr), in den Einstellungen änderbar.
- **Abwesenheitstag:** Ein Tag, der als Urlaub oder Krank markiert ist. Ganzer Tag zählt 8 h, halber Tag 4 h Ist-Arbeitszeit.
- **Heiligabend (24.12.) und Silvester (31.12.):** Gelten als halbe Tage; 4 h werden automatisch angerechnet, die restlichen 4 h können gearbeitet oder als halber Urlaubstag markiert werden.
- **Feiertag:** Gesetzliche Feiertage in Sachsen werden automatisch berücksichtigt und zählen als 8 h (bzw. reduzieren das Soll entsprechend).
- **Zeitkonto:** Kumulierter Saldo aus Ist minus Soll über alle Wochen. Der Saldo lässt sich in den Einstellungen manuell korrigieren (z. B. Startsaldo, Übertrag).

## Akteure

| Akteur | Beschreibung |
|---|---|
| Nutzer | Einzige Person, die die App nutzt (Toni). Erfasst, pflegt, prüft und exportiert die eigenen Arbeitszeiten über Android-App und Web-Interface. |
| Backend | Server, der die Daten zentral speichert, zwischen Android-App und Web-Interface synchronisiert und den CSV-Export erzeugt. |

## Use Cases

### A. Zeiterfassung

#### UC-01 Zeiterfassung live starten
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Eine Tätigkeit in dem Moment erfassen, in dem sie beginnt.
- **Ablauf:**
  1. Nutzer wählt eine Kategorie (Organisation, Arbeit, Meeting, Pause).
  2. Die App zeigt die zuletzt benutzten Titel dieser Kategorie zur direkten Auswahl an (ein Tap genügt). Alternativ gibt der Nutzer einen neuen Titel bzw. eine Jira-Ticket-ID (bei Arbeit) ein.
  3. Nutzer tippt auf „Start“; die aktuelle Uhrzeit wird als Beginn gesetzt.
  4. Der laufende Eintrag wird mit verstrichener Zeit angezeigt.
- **Regel:** Läuft bereits ein Eintrag, wird dieser beim Start eines neuen automatisch beendet (nahtloser Wechsel, Ende = Beginn des neuen Eintrags).
- **Priorität:** Muss

#### UC-02 Laufende Zeiterfassung beenden
- **Akteur:** Nutzer
- **Ziel:** Die aktuelle Tätigkeit abschließen.
- **Ablauf:**
  1. Nutzer tippt beim laufenden Eintrag auf „Stopp“.
  2. Die aktuelle Uhrzeit wird als Ende gesetzt, der Eintrag gespeichert.
- **Priorität:** Muss

#### UC-03 Pause erfassen
- **Akteur:** Nutzer
- **Ziel:** Pausen dokumentieren, ohne dass sie als Arbeitszeit zählen.
- **Ablauf:** Wie UC-01/UC-02 bzw. UC-04, mit Kategorie „Pause“.
- **Regel:** Pausen erscheinen in Tagesansicht und Export, werden aber nicht zur Arbeitszeit addiert.
- **Priorität:** Muss

#### UC-04 Eintrag nachträglich manuell anlegen
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Vergessene oder nachträglich bekannte Tätigkeiten erfassen.
- **Ablauf:**
  1. Nutzer wählt „Eintrag hinzufügen“.
  2. Nutzer gibt Datum, Beginn, Ende, Kategorie, Titel und ggf. Jira-ID ein.
  3. App prüft die Eingaben (Ende nach Beginn; Überschneidung mit anderen Einträgen → Hinweis).
  4. Eintrag wird gespeichert.
- **Priorität:** Muss

#### UC-05 Eintrag bearbeiten oder löschen
- **Akteur:** Nutzer
- **Ziel:** Fehler in bestehenden Einträgen korrigieren.
- **Ablauf:**
  1. Nutzer wählt einen Eintrag in der Tagesansicht.
  2. Nutzer ändert Zeiten, Kategorie, Titel oder Jira-ID bzw. löscht den Eintrag.
  3. Änderung wird gespeichert und synchronisiert.
- **Priorität:** Muss

#### UC-06 Arbeit einem Jira-Ticket zuordnen
- **Akteur:** Nutzer
- **Ziel:** Jeder Arbeitseintrag ist einem Jira-Ticket zuordenbar.
- **Ablauf:**
  1. Bei Kategorie „Arbeit“ gibt der Nutzer eine Jira-Ticket-ID als Text ein oder wählt eine zuletzt verwendete aus der Vorschlagsliste.
  2. Der Titel wird mit der Jira-ID vorbelegt bzw. enthält sie.
- **Regel:** Keine Anbindung an Jira; die ID ist reiner Text.
- **Priorität:** Muss

### B. Abwesenheiten und Zeitkonto

#### UC-07 Tag als Urlaub oder Krank markieren
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Abwesenheitstage so erfassen, dass sie das Zeitkonto nicht belasten.
- **Ablauf:**
  1. Nutzer wählt einen Tag (oder Zeitraum) und markiert ihn als „Urlaub“ oder „Krank“, wahlweise als ganzen oder halben Tag.
  2. Ein ganzer Tag zählt mit 8 h, ein halber mit 4 h als Ist-Arbeitszeit.
  3. Die Markierung lässt sich wieder entfernen oder ändern.
- **Priorität:** Muss

#### UC-08 Sächsische Feiertage automatisch berücksichtigen
- **Akteur:** System
- **Ziel:** Feiertage müssen nicht manuell gepflegt werden.
- **Ablauf:**
  1. Die App kennt die gesetzlichen Feiertage in Sachsen (inkl. Buß- und Bettag, Reformationstag).
  2. Fällt ein Feiertag auf einen Arbeitstag, wird er mit 8 h angerechnet und in Tages- und Reportansicht gekennzeichnet.
  3. Heiligabend und Silvester werden, wenn sie auf einen Arbeitstag fallen, als halbe Tage mit 4 h angerechnet.
- **Priorität:** Muss

#### UC-09 Wochen-Soll und Überstunden einsehen
- **Akteur:** Nutzer
- **Ziel:** Sehen, ob das Soll erreicht ist und wie viele Über- oder Minusstunden aufgelaufen sind.
- **Ablauf:**
  1. Die App summiert die Arbeitszeit (ohne Pausen, inkl. Abwesenheits- und Feiertage).
  2. Sie zeigt Ist, Soll und Differenz für den gewählten Zeitraum.
  3. Ein kumuliertes Zeitkonto zeigt den Gesamtsaldo.
- **Priorität:** Muss

#### UC-10 Einstellungen pflegen (Soll und Zeitkonto)
- **Akteur:** Nutzer
- **Ziel:** Rahmenwerte an die eigene Situation anpassen.
- **Ablauf:**
  1. Nutzer öffnet die Einstellungen.
  2. Nutzer ändert die Soll-Arbeitszeit pro Woche und/oder korrigiert den Saldo des Zeitkontos (z. B. Startsaldo).
  3. Berechnungen werden mit den neuen Werten aktualisiert.
- **Priorität:** Muss

### C. Ansichten und Auswertung

#### UC-11 Tagesansicht anzeigen
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Alle Einträge eines Tages auf einen Blick sehen und bearbeiten.
- **Ablauf:**
  1. Nutzer öffnet die Tagesansicht (Standard: heute) und kann zu anderen Tagen blättern.
  2. Angezeigt werden alle Einträge chronologisch mit Zeit, Dauer, Kategorie und Titel, der laufende Eintrag, die Tagessumme (ohne Pausen) sowie ggf. Urlaub/Krank/Feiertag.
  3. Von hier aus können Einträge gestartet, angelegt, bearbeitet und gelöscht werden (UC-01, UC-04, UC-05).
  4. Nach Auswahl einer Kategorie werden die zuletzt benutzten Titel dieser Kategorie (inkl. Jira-ID) direkt zur Auswahl angezeigt.
- **Priorität:** Muss

#### UC-12 Report für Tag, Woche oder Monat anzeigen
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Die Arbeitszeit eines Zeitraums auswerten.
- **Ablauf:**
  1. Nutzer öffnet die Reportansicht und wählt die Zeitspanne Tag, Woche oder Monat.
  2. Angezeigt werden die Summe der Arbeitszeit (ohne Pausen), Soll- und Ist-Arbeitszeit sowie die Differenz.
- **Priorität:** Muss

#### UC-13 Report nach Kategorie gruppieren
- **Akteur:** Nutzer
- **Ziel:** Sehen, wie sich die Zeit auf Organisation, Arbeit, Meeting und Pause verteilt.
- **Ablauf:** In der Reportansicht werden die Summen je Kategorie für den gewählten Zeitraum angezeigt.
- **Priorität:** Kann (spätere Ausbaustufe)

### D. Export

#### UC-14 Zeiten als CSV exportieren
- **Akteur:** Nutzer (Android-App oder Web), Backend
- **Ziel:** Zeiten archivieren oder als Nachweis weitergeben.
- **Ablauf:**
  1. Nutzer wählt „Export“ und als Zeitraum einen Monat oder einen frei wählbaren Zeitraum (von–bis).
  2. Das Backend erzeugt die CSV-Datei.
  3. Nutzer lädt die Datei herunter (Browser) bzw. speichert/teilt sie (App).
- **Spalten:** Startzeit, Endzeit, Dauer, Kategorie, Titel (mit Jira-ID)
- **Format:**
  - Trennzeichen Semikolon (Excel-kompatibel)
  - Dauer in Dezimalstunden mit Komma, z. B. `7,5`
  - Urlaub, Krank und Feiertage erscheinen als eigene Zeilen (Kategorie „Urlaub“, „Krank“ bzw. „Feiertag“, Dauer 8 bzw. 4)
- **Priorität:** Muss

### E. Offline und Synchronisation

#### UC-15 Offline erfassen
- **Akteur:** Nutzer (Android-App)
- **Ziel:** Zeiten auch ohne Internetverbindung erfassen.
- **Ablauf:**
  1. Ohne Verbindung werden alle Erfassungs- und Bearbeitungsaktionen lokal gespeichert.
  2. Die App zeigt an, dass Daten noch nicht synchronisiert sind.
- **Priorität:** Muss

#### UC-16 Daten mit dem Backend synchronisieren
- **Akteur:** Android-App, Backend
- **Ziel:** App und Web-Interface zeigen denselben Datenstand.
- **Ablauf:**
  1. Sobald eine Verbindung besteht, überträgt die App lokale Änderungen an das Backend.
  2. Änderungen aus dem Web-Interface werden in die App geladen.
  3. Bei Konflikten (gleicher Eintrag auf beiden Seiten geändert) gilt „Last Write Wins“: Die zuletzt gespeicherte Änderung (`updated_at`) gewinnt, Löschungen werden mitsynchronisiert (siehe ADR-0007).
- **Priorität:** Muss

### F. Zugang und Sicherheit

#### UC-17 Anmelden
- **Akteur:** Nutzer (Web, Android-App)
- **Ziel:** Nur der Nutzer selbst hat Zugriff auf die Daten.
- **Ablauf:**
  1. Nutzer meldet sich mit Benutzername und Passwort an.
  2. Die Sitzung bleibt in der App dauerhaft angemeldet, damit die Erfassung ohne erneuten Login möglich ist.
  3. Nutzer kann sich abmelden.
- **Priorität:** Muss

#### UC-18 Mit Passkey anmelden
- **Akteur:** Nutzer
- **Ziel:** Passwortlose, sichere Anmeldung.
- **Ablauf:** Nutzer registriert einen Passkey in den Einstellungen und meldet sich künftig damit an.
- **Priorität:** Kann (spätere Ausbaustufe, Architektur jetzt schon vorsehen)

### G. Benachrichtigungen

#### UC-19 Erinnerung bei vergessenem Stopp
- **Akteur:** System (Android-App), Nutzer
- **Ziel:** Vermeiden, dass ein Eintrag versehentlich über Stunden oder über Nacht weiterläuft.
- **Ablauf:**
  1. Ein Eintrag läuft länger als eine einstellbare Dauer (Vorschlag: 10 h) oder über eine einstellbare Uhrzeit hinaus (Vorschlag: 19:00 Uhr).
  2. Die App zeigt eine Push-Benachrichtigung: „Du hast vergessen zu stoppen.“
  3. Aus der Benachrichtigung heraus kann der Nutzer direkt stoppen oder die Endzeit korrigieren (UC-05).
- **Regel:** Funktioniert auch offline, da die Prüfung lokal in der App läuft.
- **Priorität:** Muss

## Betrieb und Technik

- Backend läuft in einer Docker-Umgebung zu Hause auf einem Raspberry Pi 5.
- Erreichbar über DuckDNS (dynamisches DNS) mit HTTPS.
- Daraus folgt: ressourcenschonendes Backend (ARM64-Image), Datensicherung der Datenbank einplanen.

## Nicht im Umfang

- Mehrbenutzerbetrieb, Rollen, Freigaben
- Anbindung an Jira (API)
- Änderungshistorie von Einträgen

## Abgeleitete Qualitätsanforderungen

- Daten müssen langfristig und nachvollziehbar archiviert werden (Nachweisfunktion).
- Live-Erfassung muss mit wenigen Taps möglich sein (einfache Bedienung): Kategorie wählen, zuletzt benutzten Titel antippen, fertig.
- Die App muss offline voll funktionsfähig sein.
- Kommunikation ausschließlich über HTTPS.

## Annahmen (bitte bestätigen)

- Am 24.12. und 31.12. werden automatisch 4 h angerechnet; jeder Tag kann zusätzlich als halber Urlaubs- oder Krankheitstag markiert werden.
- Sync-Konflikte: Die zuletzt gespeicherte Änderung gewinnt.
- Schwellwerte für die Stopp-Erinnerung (10 h bzw. 19:00 Uhr) sind Vorschläge und in den Einstellungen änderbar.
