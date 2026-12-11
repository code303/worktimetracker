# ADR-0018: Sync-Cursor als Server-Revision, Sync beim Öffnen und per Knopf

- **Status:** Akzeptiert
- **Datum:** 11.12.2026
- **Entscheider:** Toni
- **Ergänzt:** ADR-0007

## Kontext

ADR-0007 legt fest, dass `POST /api/sync` alle Server-Änderungen „seit dem letzten Abgleich“ liefert, ohne zu sagen, woran „seit“ gemessen wird. Würde der Server mit dem `updated_at` des Clients vergleichen, gingen bei falsch gehender Handyuhr oder bei spät hochgeladenen Offline-Änderungen Datensätze verloren: Sie hätten ein `updated_at`, das vor dem Cursor des anderen Geräts liegt. Offen war außerdem, welche Daten synchronisiert werden und wann die App den Abgleich auslöst.

## Entscheidung

- **Cursor:** Der Server führt einen fortlaufenden Zähler. Jede Zeile, die er speichert (über REST aus dem Web, über den Sync oder durch die automatische Auflösung nach ADR-0015), erhält `server_rev = nächster Zählerwert`. Die App merkt sich die höchste empfangene `server_rev` und sendet sie als `since`. Der Server liefert alle Zeilen mit `server_rev > since`, den neuen Cursor und seine aktuelle Uhrzeit.
- **Konflikte:** Das vom Client gesetzte `updated_at` entscheidet nur, welche Version gewinnt („Last Write Wins“, ADR-0007), nicht, was übertragen wird.
- **Umfang:** Synchronisiert werden `entries`, `absences`, `target_hours` und `settings`, damit die App Soll, Zeitkonto und Erinnerungsschwellen offline kennt. `settings` ist ein einzelner Datensatz und wird als Ganzes nach „Last Write Wins“ abgeglichen.
- **Auslöser:** Die App synchronisiert beim Öffnen, also beim Start und bei der Rückkehr in den Vordergrund, sowie über einen Sync-Knopf. Weitere Auslöser sind die Anmeldung und das Abmelden (UC-17). Es gibt keinen automatischen Sync nach jeder Änderung und keinen Hintergrund-Sync.
- **Anzeige:** Die App zeigt, ob und wie viele lokale Änderungen noch nicht synchronisiert sind (UC-15).

## Betrachtete Alternativen

- `since` als Zeitstempel aus `updated_at`: einfacher, verliert aber Änderungen bei Uhrabweichungen und verspäteten Uploads.
- `since` als Server-Zeitstempel des Empfangs: fast gleichwertig, aber zwei Schreibvorgänge in derselben Millisekunde sind nicht eindeutig geordnet.
- Sync nach jeder lokalen Änderung bzw. regelmäßig, solange die App offen ist: Daten wären schneller auf dem Server, aber mehr Netzverkehr und Fehlerfälle; von Toni nicht gewünscht.
- Hintergrund-Sync (`expo-background-task`): von Android unzuverlässig geplant, mindestens 15 Minuten Abstand.

## Konsequenzen

- Der Cursor ist unabhängig von der Uhr des Handys; es geht keine Änderung verloren.
- Jede synchronisierte Tabelle bekommt die Spalte `server_rev`, im Backend mit Index.
- Die App erhält ihre eigenen hochgeladenen Änderungen einmal zurück; das Übernehmen muss idempotent sein.
- Änderungen liegen nur auf dem Handy, bis die App das nächste Mal geöffnet oder der Knopf gedrückt wird. Geht das Handy vorher verloren, sind sie weg.
- Ein im Web gestarteter Eintrag erreicht die App und damit ihre Erinnerung (ADR-0010) erst beim nächsten Öffnen.
