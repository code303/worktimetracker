# WorkTimeTracker – Use Cases

_Stand: 11.12.2026 · Status: Entwurf zur Abnahme_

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

- **Eintrag:** Ein Zeitabschnitt mit Start, Ende, Kategorie, Titel und optional Jira-Ticket-ID. Start und Ende werden minutengenau gespeichert.
- **Keine Überlappung:** Einträge dürfen sich zeitlich nie überlappen, auch Pausen nicht. Es läuft immer höchstens ein Eintrag.
- **Kategorien (fest):** Organisation, Arbeit, Meeting, Pause.
- **Pause:** Wird wie eine Aufgabe erfasst, zählt aber **nicht** zur Arbeitszeit. Eine nachgetragene Pause innerhalb eines Arbeitseintrags teilt diesen in zwei Einträge.
- **Arbeitszeit (Ist):** Summe aller Einträge der Kategorien Organisation, Arbeit und Meeting.
- **Jira-Ticket-ID:** Kennung wie `PROJ-123`, reiner Text ohne Jira-Anbindung, in einem eigenen Feld. Bei Einträgen der Kategorie Arbeit empfohlen, aber kein Pflichtfeld; der Titel soll möglichst die Jira-ID enthalten.
- **Soll-Arbeitszeit:** 40 Stunden pro Woche, in den Einstellungen änderbar. Eine Änderung gilt ab einem gewählten Montag; frühere Wochen behalten ihr damaliges Soll.
- **Tagessoll:** Wochen-Soll / 5 für jeden Arbeitstag Mo–Fr (bei 40 h: 8 h). Samstag und Sonntag haben ein Soll von 0.
- **Abwesenheitstag:** Ein Tag, der als Urlaub oder Krank markiert ist. Ganzer Tag zählt das Tagessoll, halber Tag die Hälfte als Ist-Arbeitszeit (bei 40 h: 8 h bzw. 4 h).
- **Heiligabend (24.12.) und Silvester (31.12.):** Gelten als halbe Tage; das halbe Tagessoll (bei 40 h: 4 h) wird automatisch angerechnet, die andere Hälfte kann gearbeitet oder als halber Urlaubstag markiert werden.
- **Feiertag:** Gesetzliche Feiertage in Sachsen werden automatisch berücksichtigt. Fällt einer auf einen Arbeitstag, wird das Tagessoll als Ist gutgeschrieben; das Soll bleibt unverändert.
- **Deckel für Gutschriften:** Feiertags- und Abwesenheitsgutschrift eines Tages ergeben zusammen höchstens das Tagessoll. Urlaub oder Krankheit an einem Wochenende oder ganzen Feiertag hat keine Wirkung.
- **Zusätzliche Arbeit:** Arbeitszeit an Feiertagen, Abwesenheitstagen oder am Wochenende zählt zusätzlich zur Gutschrift und erzeugt Plusstunden.
- **Zeitkonto:** Kumulierter Saldo aus Ist minus Soll ab einem Startdatum. In den Einstellungen werden Startdatum und Startsaldo (Übertrag) festgelegt; vor dem Startdatum wird nichts gerechnet. Das Zeitkonto rechnet bis einschließlich gestern; der laufende Tag wird getrennt angezeigt.
- **Genauigkeit:** Alle Summen werden in Minuten gerechnet und als h:mm angezeigt; im CSV stehen Dezimalstunden mit 2 Nachkommastellen.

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
  2. Die App zeigt die 5 zuletzt benutzten Kombinationen aus Titel und Jira-ID dieser Kategorie zur direkten Auswahl an, die neueste oben (ein Tap genügt). Alternativ gibt der Nutzer einen neuen Titel bzw. eine Jira-Ticket-ID (bei Arbeit) ein.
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
- **Regel:** Pausen erscheinen in Tagesansicht und Export, werden aber nicht zur Arbeitszeit addiert. Wird eine Pause nachträglich in einen Arbeitseintrag gelegt, gilt UC-04: Die App bietet an, den Arbeitseintrag zu teilen.
- **Priorität:** Muss

#### UC-04 Eintrag nachträglich manuell anlegen
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Vergessene oder nachträglich bekannte Tätigkeiten erfassen.
- **Ablauf:**
  1. Nutzer wählt „Eintrag hinzufügen“.
  2. Nutzer gibt Datum, Beginn, Ende, Kategorie, Titel und ggf. Jira-ID ein.
  3. App prüft die Eingaben: Ende muss nach Beginn liegen. Überschneidet sich der Eintrag mit einem anderen, wird das Speichern abgelehnt; die App bietet an, den bestehenden Eintrag zu kürzen oder zu teilen, und ändert ihn nur nach Bestätigung.
  4. Eintrag wird gespeichert.
- **Priorität:** Muss

#### UC-05 Eintrag bearbeiten oder löschen
- **Akteur:** Nutzer
- **Ziel:** Fehler in bestehenden Einträgen korrigieren.
- **Ablauf:**
  1. Nutzer wählt einen Eintrag in der Tagesansicht.
  2. Nutzer ändert Zeiten, Kategorie, Titel oder Jira-ID bzw. löscht den Eintrag.
  3. Bei geänderten Zeiten gilt dieselbe Überlappungsprüfung wie in UC-04.
  4. Änderung wird gespeichert und synchronisiert.
- **Priorität:** Muss

#### UC-06 Arbeit einem Jira-Ticket zuordnen
- **Akteur:** Nutzer
- **Ziel:** Jeder Arbeitseintrag ist einem Jira-Ticket zuordenbar.
- **Ablauf:**
  1. Bei Kategorie „Arbeit“ gibt der Nutzer eine Jira-Ticket-ID als Text in ein eigenes Feld ein oder wählt eine zuletzt verwendete aus der Vorschlagsliste. Das Feld ist optional, damit der Live-Start nie blockiert.
  2. Der Titel wird mit der Jira-ID vorbelegt bzw. enthält sie.
- **Regel:** Keine Anbindung an Jira; die ID ist reiner Text.
- **Priorität:** Muss

### B. Abwesenheiten und Zeitkonto

#### UC-07 Tag als Urlaub oder Krank markieren
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Abwesenheitstage so erfassen, dass sie das Zeitkonto nicht belasten.
- **Ablauf:**
  1. Nutzer wählt einen Tag (oder Zeitraum) und markiert ihn als „Urlaub“ oder „Krank“, wahlweise als ganzen oder halben Tag.
  2. Ein ganzer Tag zählt mit dem Tagessoll, ein halber mit der Hälfte als Ist-Arbeitszeit.
  3. Bei einem Zeitraum werden Wochenenden und Feiertage nicht markiert. Am 24.12. und 31.12. wird ein halber Abwesenheitstag eingetragen, sodass der Tag zusammen mit der Feiertags-Gutschrift voll ist.
  4. Wird ein einzelner Tag markiert, gilt der Deckel: Gutschriften ergeben zusammen höchstens das Tagessoll (ADR-0019).
  5. Die Markierung lässt sich wieder entfernen oder ändern.
- **Priorität:** Muss

#### UC-08 Sächsische Feiertage automatisch berücksichtigen
- **Akteur:** System
- **Ziel:** Feiertage müssen nicht manuell gepflegt werden.
- **Ablauf:**
  1. Die App kennt die gesetzlichen Feiertage in Sachsen (inkl. Buß- und Bettag, Reformationstag).
  2. Fällt ein Feiertag auf einen Arbeitstag, wird das Tagessoll angerechnet und der Tag in Tages- und Reportansicht gekennzeichnet.
  3. Heiligabend und Silvester werden, wenn sie auf einen Arbeitstag fallen, als halbe Tage mit dem halben Tagessoll angerechnet.
- **Priorität:** Muss

#### UC-09 Wochen-Soll und Überstunden einsehen
- **Akteur:** Nutzer
- **Ziel:** Sehen, ob das Soll erreicht ist und wie viele Über- oder Minusstunden aufgelaufen sind.
- **Ablauf:**
  1. Die App summiert die Arbeitszeit (ohne Pausen, inkl. Abwesenheits- und Feiertage).
  2. Sie zeigt Ist, Soll und Differenz für den gewählten Zeitraum.
  3. Ein kumuliertes Zeitkonto zeigt den Gesamtsaldo ab dem Startdatum bis einschließlich gestern, einschließlich Startsaldo.
  4. Der heutige Tag wird getrennt mit Ist, Soll und Differenz angezeigt.
- **Priorität:** Muss

#### UC-10 Einstellungen pflegen (Soll und Zeitkonto)
- **Akteur:** Nutzer
- **Ziel:** Rahmenwerte an die eigene Situation anpassen.
- **Ablauf:**
  1. Nutzer öffnet die Einstellungen.
  2. Nutzer ändert die Soll-Arbeitszeit pro Woche mit einem Datum „gültig ab“ (immer ein Montag) und/oder legt Startdatum und Startsaldo des Zeitkontos fest.
  3. Berechnungen werden mit den neuen Werten aktualisiert; Wochen vor dem „gültig ab“ behalten ihr bisheriges Soll.
- **Priorität:** Muss

### C. Ansichten und Auswertung

#### UC-11 Tagesansicht anzeigen
- **Akteur:** Nutzer (Android-App, Web)
- **Ziel:** Alle Einträge eines Tages auf einen Blick sehen und bearbeiten.
- **Ablauf:**
  1. Nutzer öffnet die Tagesansicht (Standard: heute) und kann zu anderen Tagen blättern.
  2. Angezeigt werden alle Einträge chronologisch mit Zeit, Dauer, Kategorie und Titel, der laufende Eintrag, die Tagessumme (ohne Pausen) sowie ggf. Urlaub/Krank/Feiertag.
  3. Von hier aus können Einträge gestartet, angelegt, bearbeitet und gelöscht werden (UC-01, UC-04, UC-05).
  4. Nach Auswahl einer Kategorie werden die 5 zuletzt benutzten Titel dieser Kategorie (inkl. Jira-ID) direkt zur Auswahl angezeigt.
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
- **Spalten:** Startzeit, Endzeit, Dauer, Kategorie, Titel, Jira-ID (leer, wenn nicht gesetzt)
- **Format:**
  - Trennzeichen Semikolon (Excel-kompatibel)
  - Dauer = Ende minus Beginn in Dezimalstunden mit Komma und 2 Nachkommastellen, z. B. `7,50`
  - Zeitstempel in Europe/Berlin im Format `09.12.2026 08:00`
  - Urlaub, Krank und Feiertage erscheinen als eigene Zeilen (Kategorie „Urlaub“, „Krank“ bzw. „Feiertag“, Dauer = gutgeschriebene Zeit, bei 40 h also 8 bzw. 4); Startzeit enthält nur das Datum, Endzeit bleibt leer
  - Laufende Einträge werden nicht exportiert; Pausen erscheinen mit Kategorie „Pause“
- **Priorität:** Muss

### E. Offline und Synchronisation

#### UC-15 Offline erfassen
- **Akteur:** Nutzer (Android-App)
- **Ziel:** Zeiten auch ohne Internetverbindung erfassen.
- **Ablauf:**
  1. Ohne Verbindung werden alle Erfassungs- und Bearbeitungsaktionen lokal gespeichert.
  2. Die App zeigt an, dass Daten noch nicht synchronisiert sind, und wie viele Änderungen offen sind.
- **Priorität:** Muss

#### UC-16 Daten mit dem Backend synchronisieren
- **Akteur:** Android-App, Backend
- **Ziel:** App und Web-Interface zeigen denselben Datenstand.
- **Ablauf:**
  1. Beim Öffnen der App (Start oder Rückkehr in den Vordergrund) und per Sync-Knopf überträgt die App lokale Änderungen an das Backend, sofern eine Verbindung besteht. Einen automatischen Sync nach jeder Änderung oder im Hintergrund gibt es nicht.
  2. Im selben Abgleich werden Änderungen aus dem Web-Interface in die App geladen, auch Einstellungen, Soll-Historie und Abwesenheiten. Welche Änderungen neu sind, bestimmt eine Revisionsnummer des Servers, nicht die Uhrzeit des Handys (ADR-0018).
  3. Bei Konflikten (gleicher Eintrag auf beiden Seiten geändert) gilt „Last Write Wins“: Die zuletzt gespeicherte Änderung (`updated_at`) gewinnt, Löschungen werden mitsynchronisiert (siehe ADR-0007).
  4. Laufen nach dem Abgleich zwei Einträge gleichzeitig, wird der früher gestartete mit Ende = Start des späteren beendet.
  5. Überlappen sich nach dem Abgleich zwei Einträge, wird der früher begonnene bis zum Start des späteren gekürzt. Liegt ein Eintrag vollständig in einem anderen, wird der äußere geteilt, sodass keine Zeit verloren geht. Bei gleichem Start gilt der zuletzt gespeicherte als der spätere.
  6. Hat der Abgleich Einträge gekürzt oder geteilt, zeigt die App einen Hinweis mit den betroffenen Einträgen (siehe ADR-0015).
- **Priorität:** Muss

### F. Zugang und Sicherheit

#### UC-17 Anmelden
- **Akteur:** Nutzer (Web, Android-App)
- **Ziel:** Nur der Nutzer selbst hat Zugriff auf die Daten.
- **Ablauf:**
  1. Nutzer meldet sich mit Benutzername und Passwort an.
  2. Die Sitzung bleibt in der App dauerhaft angemeldet, damit die Erfassung ohne erneuten Login möglich ist.
  3. Nutzer kann sich abmelden. Die App synchronisiert vorher; gelingt das nicht, warnt sie, dass nicht synchronisierte Änderungen verloren gehen, und meldet erst nach Bestätigung ab.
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
  3. Startet ein Eintrag erst nach der Uhrzeitschwelle, gilt nur die Dauer-Schwelle. Das gilt für alle Kategorien, auch Pausen.
  4. Die Benachrichtigung bietet zwei Aktionen: „Jetzt stoppen“ (Ende = aktuelle Uhrzeit) und „Endzeit wählen“ (öffnet den Eintrag mit dem Zeitpunkt der Erinnerung als vorgeschlagenem Ende, UC-05).
- **Regel:** Funktioniert auch offline, da die Prüfung lokal in der App läuft. Ein im Web gestarteter Eintrag wird erst erinnert, nachdem die App ihn beim nächsten Öffnen synchronisiert hat.
- **Priorität:** Muss

## Betrieb und Technik

- Backend läuft in einer Docker-Umgebung zu Hause auf einem Raspberry Pi 5.
- Erreichbar über DuckDNS (dynamisches DNS) mit HTTPS.
- Daraus folgt: ressourcenschonendes Backend (ARM64-Image, auf dem Pi gebaut). Datensicherung täglich auf ein zweites Laufwerk, Abholung durch den Windows-PC (ADR-0020).
- Der einzige Benutzer wird per CLI-Befehl im Container angelegt; derselbe Befehl setzt ein vergessenes Passwort neu.

## Nicht im Umfang

- Mehrbenutzerbetrieb, Rollen, Freigaben
- Anbindung an Jira (API)
- Änderungshistorie von Einträgen

## Abgeleitete Qualitätsanforderungen

- Daten müssen langfristig und nachvollziehbar archiviert werden (Nachweisfunktion).
- Live-Erfassung muss mit wenigen Taps möglich sein (einfache Bedienung): Kategorie wählen, zuletzt benutzten Titel antippen, fertig.
- Die App muss offline voll funktionsfähig sein.
- Kommunikation ausschließlich über HTTPS.

## Annahmen

- Schwellwerte für die Stopp-Erinnerung (10 h bzw. 19:00 Uhr) sind Vorschläge und in den Einstellungen änderbar.
