# WorkTimeTracker – Product Requirements Document (PRD)

_Version 1.0 · Stand: 09.12.2026 · Owner: Toni · Status: Entwurf zur Abnahme_

Verwandte Dokumente: [use-cases.md](../use-cases.md) (UC-01 bis UC-19, Details zu Abläufen) · [umsetzungsplan.md](../plans/umsetzungsplan.md) (Architektur, Phasen, Prompts für Claude Code)

---

## 1. Zusammenfassung

WorkTimeTracker ist eine persönliche Arbeitszeiterfassung für genau eine Person. Arbeitszeiten werden auf dem Android-Smartphone live per Start/Stopp oder nachträglich erfasst, auch ohne Internet. Ein Web-Interface bietet dieselben Funktionen im Browser. Alle Daten liegen auf einem eigenen Server (Raspberry Pi 5 zu Hause) und lassen sich als CSV exportieren.

## 2. Problem und Motivation

- Die eigene Arbeitszeit soll lückenlos und mit wenig Aufwand dokumentiert werden.
- Es fehlt ein schneller Überblick, ob das Wochen-Soll von 40 Stunden erreicht ist und wie das Überstundenkonto steht.
- Bei späteren Nachfragen (z. B. vom Arbeitgeber) soll ein belastbarer, exportierbarer Nachweis vorliegen.
- Arbeit ist an Jira-Tickets gebunden; die Zeit pro Ticket soll nachvollziehbar sein.
- Fremde Cloud-Dienste sollen nicht genutzt werden; die Daten bleiben beim Nutzer.

## 3. Ziele und Nicht-Ziele

### Ziele
1. Eine Tätigkeit mit **höchstens zwei Taps** starten (Kategorie wählen, zuletzt benutzten Titel antippen).
2. Jederzeit sehen: Ist, Soll und Saldo für Tag, Woche, Monat sowie das kumulierte Zeitkonto.
3. Volle Funktion der App **ohne Internet**, automatische Synchronisation danach.
4. CSV-Export für Monat oder freien Zeitraum, direkt in Excel lesbar.
5. Betrieb vollständig auf eigener Hardware.

### Nicht-Ziele
- Mehrbenutzerbetrieb, Rollen, Freigabeprozesse
- Anbindung an Jira (API); Jira-IDs sind reiner Text
- Änderungshistorie von Einträgen
- iOS-App, Veröffentlichung im Play Store
- Offline-Betrieb des Web-Interfaces
- Lohn- oder Rechnungsfunktionen

## 4. Zielnutzer

**Toni** (einziger Nutzer): Erfasst die eigene Arbeitszeit, arbeitet mit Jira-Tickets, nutzt unterwegs das Android-Smartphone und am Rechner den Browser. Technisch versiert (TypeScript, Node.js, React), betreibt einen eigenen Server mit Docker.

## 5. Fachliche Regeln

| Regel | Beschreibung |
|---|---|
| Kategorien | Fest: Organisation, Arbeit, Meeting, Pause |
| Arbeitszeit | Summe aus Organisation, Arbeit, Meeting. **Pause zählt nicht.** |
| Jira | Einträge der Kategorie Arbeit tragen eine Jira-Ticket-ID (Text), der Titel enthält sie möglichst |
| Wechsel | Start eines neuen Eintrags beendet den laufenden automatisch (Ende = neuer Beginn) |
| Soll | 40 h pro Woche, 8 h pro Arbeitstag (Mo–Fr), in den Einstellungen änderbar |
| Urlaub / Krank | Tagesmarkierung, ganzer Tag = 8 h, halber Tag = 4 h Ist |
| Feiertage | Gesetzliche Feiertage in Sachsen automatisch, zählen 8 h; 24.12. und 31.12. als halbe Tage (4 h) |
| Zeitkonto | Kumulierter Saldo Ist − Soll über alle Wochen, in den Einstellungen korrigierbar (Startsaldo) |
| Mitternacht | Ein Eintrag über Mitternacht zählt zum Starttag |
| Zeitzone | Speicherung in UTC, Berechnung und Anzeige in Europe/Berlin |

## 6. Funktionale Anforderungen

Priorität: **M** = Muss (Version 1.0), **K** = Kann (spätere Version)

| ID | Anforderung | Use Case | App | Web | Prio |
|---|---|---|:-:|:-:|:-:|
| F-01 | Eintrag live starten mit Kategorie und Titel/Jira-ID | UC-01 | ✓ | ✓ | M |
| F-02 | Laufenden Eintrag stoppen; Anzeige der laufenden Dauer | UC-02 | ✓ | ✓ | M |
| F-03 | Nahtloser Wechsel beim Start eines neuen Eintrags | UC-01 | ✓ | ✓ | M |
| F-04 | Pause als eigene Kategorie, nicht in Arbeitszeit | UC-03 | ✓ | ✓ | M |
| F-05 | Eintrag nachträglich anlegen mit Prüfung (Ende > Beginn, Hinweis bei Überschneidung) | UC-04 | ✓ | ✓ | M |
| F-06 | Eintrag bearbeiten und löschen | UC-05 | ✓ | ✓ | M |
| F-07 | Nach Kategorieauswahl zuletzt benutzte Titel (inkl. Jira-ID) zur Direktauswahl | UC-01, UC-06, UC-11 | ✓ | ✓ | M |
| F-08 | Tage als Urlaub oder Krank markieren, ganz oder halb | UC-07 | ✓ | ✓ | M |
| F-09 | Sächsische Feiertage und halbe Tage 24./31.12. automatisch | UC-08 | ✓ | ✓ | M |
| F-10 | Ist, Soll, Differenz und kumuliertes Zeitkonto anzeigen | UC-09 | ✓ | ✓ | M |
| F-11 | Einstellungen: Wochen-Soll, Zeitkonto-Korrektur, Erinnerungsschwellen | UC-10 | ✓ | ✓ | M |
| F-12 | Tagesansicht als Startbildschirm, Blättern zwischen Tagen | UC-11 | ✓ | ✓ | M |
| F-13 | Report für Tag, Woche, Monat mit Arbeitszeit (ohne Pausen), Soll und Ist | UC-12 | ✓ | ✓ | M |
| F-14 | Report gruppiert nach Kategorie | UC-13 | ✓ | ✓ | K |
| F-15 | CSV-Export für Monat oder freien Zeitraum, erzeugt vom Backend | UC-14 | ✓ | ✓ | M |
| F-16 | Offline erfassen mit Anzeige „nicht synchronisiert“ | UC-15 | ✓ | – | M |
| F-17 | Automatische Synchronisation mit dem Backend | UC-16 | ✓ | – | M |
| F-18 | Erinnerung „Du hast vergessen zu stoppen“ (nach 10 h oder ab 19:00, einstellbar) | UC-19 | ✓ | – | M |
| F-19 | Login mit Passwort, App bleibt angemeldet | UC-17 | ✓ | ✓ | M |
| F-20 | Login mit Passkey | UC-18 | ✓ | ✓ | K |

### CSV-Format (F-15)

- Spalten: `Startzeit;Endzeit;Dauer;Kategorie;Titel`
- Trennzeichen Semikolon, UTF-8 mit BOM (Excel-kompatibel)
- Dauer in Dezimalstunden mit Komma, z. B. `7,5`
- Urlaub, Krank und Feiertage als eigene Zeilen mit Kategorie „Urlaub“, „Krank“ bzw. „Feiertag“ und Dauer 8 bzw. 4

## 7. Nicht-funktionale Anforderungen

| ID | Bereich | Anforderung |
|---|---|---|
| N-01 | Bedienbarkeit | Live-Start in höchstens zwei Taps; Start/Stopp groß und ohne Scrollen erreichbar |
| N-02 | Offline | Alle Erfassungs- und Bearbeitungsfunktionen der App ohne Netz nutzbar |
| N-03 | Synchronisation | Konfliktregel: die zuletzt gespeicherte Änderung gewinnt; Löschungen werden mitsynchronisiert |
| N-04 | Konsistenz | App, Web und Backend berechnen Summen, Soll und Feiertage mit derselben Logik |
| N-05 | Sicherheit | Zugriff nur über HTTPS (TLS am vorhandenen Reverse Proxy); Passwort gehasht; Login-Versuche begrenzt |
| N-06 | Datenhaltung | Daten liegen ausschließlich auf eigener Hardware; keine Cloud-Dienste von Drittanbietern, auch nicht für den App-Build |
| N-07 | Archivierung | Daten bleiben unbegrenzt erhalten; tägliche Sicherung der Datenbank |
| N-08 | Betrieb | Ein Docker-Container (linux/arm64) auf Raspberry Pi 5, SQLite als eine Datei |
| N-09 | Wartbarkeit | Durchgehend TypeScript; Fachlogik mit Unit-Tests abgedeckt; CI für Lint, Typecheck, Tests |
| N-10 | Sprache | Oberfläche auf Deutsch |

## 8. Systemüberblick

- **Android-App:** React Native (Expo), lokale SQLite-Datenbank, lokale Benachrichtigungen, APK lokal mit Android Studio gebaut, Sideloading
- **Web-Interface:** React (Vite), nur online, wird vom Backend ausgeliefert
- **Backend:** Node.js + TypeScript (Fastify), SQLite, REST-API, Sync-Endpunkt, CSV-Export
- **Gemeinsames Paket `shared`:** Schemas, Rechenlogik, Feiertage, CSV-Format
- **Infrastruktur:** Raspberry Pi 5, Docker, vorhandener Reverse Proxy mit TLS, DuckDNS

Details: [umsetzungsplan.md](../plans/umsetzungsplan.md), Abschnitt 2.

## 9. Releases

| Release | Inhalt | Abnahmekriterium |
|---|---|---|
| **1.0 (MVP)** | Alle Anforderungen mit Priorität M | Eine reale Arbeitswoche wird ausschließlich mit WorkTimeTracker erfasst; der CSV-Export stimmt mit den Report-Summen überein |
| **1.1** | F-14 Report nach Kategorie | Kategoriesummen ergeben in Summe die Gesamtzeit |
| **1.2** | F-20 Passkeys | Login am Handy und im Browser ohne Passwort möglich |

## 10. Erfolgskriterien

- Nach vier Wochen Nutzung sind alle Arbeitstage lückenlos erfasst.
- Ein laufender Eintrag wird im Schnitt in unter 5 Sekunden gestartet.
- Kein Datenverlust nach Offline-Phasen (Stichprobe: Erfassung im Flugmodus, danach Abgleich im Web).
- Der Monatsexport lässt sich ohne Nacharbeit in Excel öffnen.

## 11. Annahmen

- Arbeitstage sind Montag bis Freitag.
- Halbe Tage am 24.12. und 31.12. werden automatisch angerechnet (Lesart aus dem Interview).
- Erinnerungsschwellen 10 h und 19:00 Uhr sind Startwerte.

## 12. Risiken

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Ausfall des Pi oder der SD-Karte | Datenverlust | Tägliches Backup auf ein zweites Medium; Datenbank möglichst auf SSD |
| Verlust des APK-Signaturschlüssels | Updates nur nach Neuinstallation | Keystore sicher und doppelt aufbewahren |
| Android beschränkt Hintergrund-Benachrichtigungen | Erinnerung kommt nicht | Exakte Alarme anfragen, Akku-Optimierung für die App deaktivieren |
| Uhrzeit auf dem Handy falsch | Falsche Zeiten, Sync-Konflikte falsch gelöst | Automatische Netzwerkzeit voraussetzen; Server-Zeit beim Sync mitsenden |
| Dienst aus dem Internet erreichbar | Angriffe auf den Login | Rate Limit, starkes Passwort, später Passkeys |

## 13. Offene Punkte

Keine. Änderungen an Anforderungen werden in [use-cases.md](../use-cases.md) und diesem PRD nachgezogen.
