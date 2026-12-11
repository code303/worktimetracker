# ADR-0019: Soll ab Montag, Gutschriften höchstens ein Tagessoll, Zeitkonto bis gestern

- **Status:** Akzeptiert
- **Datum:** 11.12.2026
- **Entscheider:** Toni
- **Ergänzt:** ADR-0016

## Kontext

ADR-0016 legt Soll-Historie, Tagessoll und Gutschriften fest. Bei der Prüfung des Umsetzungsplans am 11.12.2026 blieben drei Fälle offen:

- Eine Soll-Änderung mitten in der Woche würde einer Woche zwei Sollwerte geben.
- Treffen Feiertag und Abwesenheit auf denselben Tag (z. B. ganzer Urlaub am 24.12. oder einzeln markierter Urlaub an einem Feiertag), würde doppelt gutgeschrieben. ADR-0016 regelt das nur für Zeiträume.
- Zählt der laufende Tag mit vollem Soll, steht das Zeitkonto morgens um ein Tagessoll im Minus.

## Entscheidung

- **Soll ab Montag:** Das Datum „gültig ab“ einer Soll-Änderung ist immer ein Montag. Jede Woche hat damit genau ein Wochen-Soll.
- **Deckel für Gutschriften:** Feiertags- und Abwesenheitsgutschrift eines Tages ergeben zusammen höchstens das Tagessoll. An Tagen mit Soll 0 (Wochenende) und an ganzen Feiertagen hat eine Abwesenheit keine Wirkung. Am 24.12. und 31.12. ergänzt eine Abwesenheit die halbe Feiertagsgutschrift bis zum vollen Tagessoll. Echte Arbeitszeit zählt immer zusätzlich (ADR-0016).
- **Zeitkonto bis gestern:** Das kumulierte Zeitkonto rechnet vom Startdatum bis einschließlich gestern. Der heutige Tag wird getrennt angezeigt (Ist, Soll und Differenz heute). Reports für Tag, Woche und Monat zeigen den gewählten Zeitraum vollständig, auch wenn er heute einschließt.

## Betrachtete Alternativen

- „Gültig ab“ an jedem Tag: taggenau, aber gemischtes Wochen-Soll und schwerer zu prüfen.
- Markieren an Wochenenden und Feiertagen verbieten: verhindert Doppelzählung ebenso, macht aber einzelne Markierungen unnötig umständlich.
- Zeitkonto einschließlich heute: einfacher, aber den ganzen Tag über ein irreführendes Minus.

## Konsequenzen

- Die Einstellungen bieten für „gültig ab“ nur Montage an; das Schema in `shared` prüft das.
- Die Gutschrift eines Tages ist `min(Tagessoll, Feiertag + Abwesenheit)`; Unit-Tests decken 24./31.12., Urlaub an Feiertagen und am Wochenende ab.
- Die Zeitkonto-Funktion in `shared` bekommt das heutige Datum als Parameter, damit sie testbar bleibt.
