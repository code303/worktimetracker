# ADR-0016: Zeit-, Soll-, Feiertags- und Zeitkontoregeln zentral in `shared`

- **Status:** Akzeptiert
- **Datum:** 10.12.2026
- **Entscheider:** Toni
- **Ersetzt:** ADR-0012
- **Ergänzt durch:** [ADR-0019](0019-soll-ab-montag-gutschrift-deckel-zeitkonto-bis-gestern.md) (Soll ab Montag, Deckel für Gutschriften, Zeitkonto bis gestern), [ADR-0021](0021-zeitberechnung-und-ueberlappungs-randfaelle.md) (Zeitzone über Intl, Soll in Minuten)

## Kontext

Arbeitszeit, Soll, Saldo, Urlaub, Krankheit und sächsische Feiertage müssen in App, Web und Backend identisch berechnet werden. ADR-0012 ging von festen 8 h pro Tag aus und ließ offen, ob Feiertage das Ist erhöhen oder das Soll senken, wie eine Soll-Änderung wirkt und ab wann das Zeitkonto zählt. Das wurde in der Klärung der Use Cases am 10.12.2026 entschieden.

## Entscheidung

- **Zeit:** Zeitpunkte werden minutengenau in UTC gespeichert und in Europe/Berlin berechnet und angezeigt. Alle Summen werden in Minuten gerechnet. Ein Eintrag über Mitternacht zählt zum Starttag.
- **Soll:** Das Wochen-Soll (Standard 40 h) wird mit einem Datum „gültig ab“ gepflegt; es gilt der jüngste Wert mit „gültig ab“ ≤ Tag. Änderungen wirken nicht rückwirkend.
- **Tagessoll:** Wochen-Soll / 5 für Mo–Fr; Samstag und Sonntag haben Soll 0.
- **Gutschriften:** Feiertage, Urlaub und Krankheit werden als Ist gutgeschrieben, das Soll bleibt unverändert. Ganzer Tag = Tagessoll, halber Tag = halbes Tagessoll. 24.12. und 31.12. gelten auf Arbeitstagen als halbe Feiertage.
- **Feiertage:** Die gesetzlichen Feiertage in Sachsen (inkl. Reformationstag und Buß- und Bettag) werden im Code aus dem Osterdatum berechnet.
- **Zusätzliche Arbeit:** Gearbeitete Zeit an Feiertagen, Abwesenheitstagen und am Wochenende zählt zusätzlich zur Gutschrift.
- **Abwesenheitszeiträume:** Beim Markieren eines Zeitraums werden Wochenenden und Feiertage übersprungen; am 24.12. und 31.12. wird ein halber Abwesenheitstag eingetragen.
- **Zeitkonto:** Saldo Ist − Soll ab einem einstellbaren Startdatum, zuzüglich Startsaldo. Vor dem Startdatum wird nichts gerechnet.

## Betrachtete Alternativen

- Feiertage und Abwesenheiten senken das Soll statt das Ist zu erhöhen: gleicher Saldo, aber Ist zeigt nur echte Arbeit; CSV-Zeilen mit Dauer passen dann nicht.
- Feste Gutschrift von 8 h bzw. 4 h unabhängig vom Soll: bei Teilzeit entstünden Plusstunden an Feiertagen.
- Soll je Wochentag einstellbar: flexibler, aber mehr Einstellungen ohne aktuellen Bedarf.
- Rückwirkendes Soll: einfacher, verschiebt aber den gesamten bisherigen Saldo.
- Feiertags-API aus dem Internet: Abhängigkeit, offline nicht verfügbar.

## Konsequenzen

- Das Soll braucht eine kleine Historie (Tabelle `target_hours`), Einstellungen enthalten Startdatum und Startsaldo.
- Die Regeln werden mit Unit-Tests abgesichert, u. a. gegen eine feste Feiertagsliste, Soll-Wechsel und Teilzeit.
- Ändert sich die Feiertagsregelung in Sachsen, muss der Code angepasst werden.
