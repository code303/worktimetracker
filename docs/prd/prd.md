# WorkTimeTracker – Product Requirements Document (PRD)

_Version 1.2 · Stand: 11.12.2026 · Owner: Toni · Status: Entwurf zur Abnahme_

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
3. Volle Funktion der App **ohne Internet**, Synchronisation beim nächsten Öffnen der App oder per Knopf.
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
| Jira | Optionales eigenes Feld Jira-Ticket-ID (Text), bei Arbeit empfohlen; der Titel enthält sie möglichst |
| Wechsel | Start eines neuen Eintrags beendet den laufenden automatisch (Ende = neuer Beginn); es läuft höchstens ein Eintrag |
| Überlappung | Einträge dürfen sich nie überlappen, auch Pausen nicht. Speichern wird abgelehnt; die App bietet an, den bestehenden Eintrag zu kürzen oder zu teilen |
| Soll | 40 h pro Woche, in den Einstellungen änderbar mit Datum „gültig ab“ (immer ein Montag, nicht rückwirkend) |
| Tagessoll | Wochen-Soll / 5 je Arbeitstag Mo–Fr (bei 40 h: 8 h); Wochenende 0 |
| Urlaub / Krank | Tagesmarkierung, ganzer Tag = Tagessoll, halber Tag = halbes Tagessoll als Ist; bei Zeiträumen werden Wochenenden und Feiertage übersprungen |
| Feiertage | Gesetzliche Feiertage in Sachsen automatisch, Gutschrift = Tagessoll als Ist; 24.12. und 31.12. als halbe Tage |
| Deckel | Feiertags- und Abwesenheitsgutschrift eines Tages zusammen höchstens ein Tagessoll; Abwesenheit am Wochenende oder an ganzen Feiertagen ohne Wirkung |
| Zusätzliche Arbeit | Arbeit an Feiertagen, Abwesenheitstagen und Wochenenden zählt zusätzlich zur Gutschrift |
| Zeitkonto | Kumulierter Saldo Ist − Soll ab einem Startdatum mit Startsaldo, beides in den Einstellungen; gerechnet bis einschließlich gestern, der heutige Tag wird getrennt angezeigt |
| Genauigkeit | Minutengenau; Anzeige h:mm, CSV in Dezimalstunden mit 2 Nachkommastellen |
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
| F-05 | Eintrag nachträglich anlegen mit Prüfung (Ende > Beginn, Überschneidung wird abgelehnt mit Angebot zum Kürzen/Teilen) | UC-04 | ✓ | ✓ | M |
| F-06 | Eintrag bearbeiten und löschen | UC-05 | ✓ | ✓ | M |
| F-07 | Nach Kategorieauswahl die 5 zuletzt benutzten Titel (inkl. Jira-ID) zur Direktauswahl | UC-01, UC-06, UC-11 | ✓ | ✓ | M |
| F-08 | Tage als Urlaub oder Krank markieren, ganz oder halb | UC-07 | ✓ | ✓ | M |
| F-09 | Sächsische Feiertage und halbe Tage 24./31.12. automatisch | UC-08 | ✓ | ✓ | M |
| F-10 | Ist, Soll, Differenz und kumuliertes Zeitkonto (bis gestern) anzeigen, heute getrennt | UC-09 | ✓ | ✓ | M |
| F-11 | Einstellungen: Wochen-Soll mit „gültig ab“ (Montag), Startdatum und Startsaldo des Zeitkontos, Erinnerungsschwellen | UC-10 | ✓ | ✓ | M |
| F-12 | Tagesansicht als Startbildschirm, Blättern zwischen Tagen | UC-11 | ✓ | ✓ | M |
| F-13 | Report für Tag, Woche, Monat mit Arbeitszeit (ohne Pausen), Soll und Ist | UC-12 | ✓ | ✓ | M |
| F-14 | Report gruppiert nach Kategorie | UC-13 | ✓ | ✓ | K |
| F-15 | CSV-Export für Monat oder freien Zeitraum, erzeugt vom Backend | UC-14 | ✓ | ✓ | M |
| F-16 | Offline erfassen mit Anzeige „nicht synchronisiert“ und Zahl der offenen Änderungen | UC-15 | ✓ | – | M |
| F-17 | Synchronisation mit dem Backend beim Öffnen der App und per Sync-Knopf; Überlappungen werden automatisch gekürzt bzw. geteilt, mit Hinweis | UC-16 | ✓ | – | M |
| F-18 | Erinnerung „Du hast vergessen zu stoppen“ (nach 10 h oder ab 19:00, einstellbar; Start nach 19:00 nur 10-h-Regel) mit Aktionen „Jetzt stoppen“ und „Endzeit wählen“ | UC-19 | ✓ | – | M |
| F-19 | Login mit Passwort, App bleibt angemeldet; Abmelden synchronisiert vorher bzw. warnt vor Datenverlust | UC-17 | ✓ | ✓ | M |
| F-20 | Login mit Passkey | UC-18 | ✓ | ✓ | K |

### CSV-Format (F-15)

- Spalten: `Startzeit;Endzeit;Dauer;Kategorie;Titel;Jira-ID`
- Trennzeichen Semikolon, UTF-8 mit BOM (Excel-kompatibel)
- Dauer = Ende minus Beginn in Dezimalstunden mit Komma und 2 Nachkommastellen, z. B. `7,50`
- Zeitstempel in Europe/Berlin im Format `09.12.2026 08:00`
- Urlaub, Krank und Feiertage als eigene Zeilen mit Kategorie „Urlaub“, „Krank“ bzw. „Feiertag“ und der gutgeschriebenen Dauer (bei 40 h: 8 bzw. 4); Startzeit enthält nur das Datum, Endzeit bleibt leer
- Laufende Einträge werden nicht exportiert; Pausen schon
- Details: ADR-0017

## 7. Nicht-funktionale Anforderungen

| ID | Bereich | Anforderung |
|---|---|---|
| N-01 | Bedienbarkeit | Live-Start in höchstens zwei Taps; Start/Stopp groß und ohne Scrollen erreichbar |
| N-02 | Offline | Alle Erfassungs- und Bearbeitungsfunktionen der App ohne Netz nutzbar |
| N-03 | Synchronisation | Konfliktregel: die zuletzt gespeicherte Änderung gewinnt; Löschungen werden mitsynchronisiert; nach dem Sync gibt es keine Überlappungen (ADR-0015); der Sync-Cursor hängt nicht von der Handyuhr ab (ADR-0018) |
| N-04 | Konsistenz | App, Web und Backend berechnen Summen, Soll und Feiertage mit derselben Logik |
| N-05 | Sicherheit | Zugriff nur über HTTPS (TLS am vorhandenen Reverse Proxy); Passwort gehasht; Login-Versuche begrenzt |
| N-06 | Datenhaltung | Daten liegen ausschließlich auf eigener Hardware; keine Cloud-Dienste von Drittanbietern, auch nicht für den App-Build |
| N-07 | Archivierung | Daten bleiben unbegrenzt erhalten; tägliche Sicherung der Datenbank auf ein zweites Laufwerk (30 Stände), zusätzlich vom Windows-PC abgeholt (ADR-0020) |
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
- Erinnerungsschwellen 10 h und 19:00 Uhr sind Startwerte.

## 12. Risiken

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Ausfall des Pi oder der SD-Karte | Datenverlust | Tägliches Backup auf ein zweites Laufwerk, Kopie auf dem Windows-PC; Datenbank möglichst auf SSD |
| Änderungen nur auf dem Handy (Sync nur beim Öffnen/per Knopf) | Verlust bei Handyverlust oder -defekt | Anzeige der offenen Änderungen; App regelmäßig öffnen |
| Verlust des APK-Signaturschlüssels | Updates nur nach Neuinstallation | Keystore sicher und doppelt aufbewahren |
| Android beschränkt Hintergrund-Benachrichtigungen | Erinnerung kommt nicht | Exakte Alarme anfragen, Akku-Optimierung für die App deaktivieren |
| Uhrzeit auf dem Handy falsch | Falsche Zeiten, Sync-Konflikte falsch gelöst | Automatische Netzwerkzeit voraussetzen; Server-Zeit beim Sync mitsenden |
| Dienst aus dem Internet erreichbar | Angriffe auf den Login | Rate Limit, starkes Passwort, später Passkeys |

## 13. Offene Punkte

Keine. Änderungen an Anforderungen werden in [use-cases.md](../use-cases.md) und diesem PRD nachgezogen.
