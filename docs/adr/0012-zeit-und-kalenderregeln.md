# ADR-0012: Zeitzone, Kalender- und Feiertagsregeln zentral in `shared`

- **Status:** Ersetzt durch [ADR-0016](0016-zeit-soll-und-zeitkonto-regeln.md)
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Arbeitszeit, Soll, Saldo, Urlaub, Krankheit und sächsische Feiertage müssen in App, Web und Backend identisch berechnet werden. Fehler hier verfälschen den Nachweis.

## Entscheidung

Zeitpunkte werden in UTC gespeichert und in Europe/Berlin berechnet und angezeigt. Ein Eintrag über Mitternacht zählt zum Starttag. Arbeitstage sind Mo–Fr mit 8 h Soll. Die gesetzlichen Feiertage in Sachsen (inkl. Reformationstag und Buß- und Bettag) werden im Code aus dem Osterdatum berechnet; 24.12. und 31.12. gelten als halbe Tage (4 h). Urlaub und Krankheit zählen 8 h bzw. 4 h als Ist.

## Betrachtete Alternativen

- Feiertags-API aus dem Internet: Abhängigkeit, offline nicht verfügbar.
- Feiertage manuell pflegen: fehleranfällig.

## Konsequenzen

- Die Regeln werden mit Unit-Tests gegen eine feste Feiertagsliste abgesichert.
- Ändert sich die Feiertagsregelung in Sachsen, muss der Code angepasst werden.
