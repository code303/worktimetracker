# ADR-0021: Zeitberechnung ohne Datumsbibliothek, Soll in Minuten, Randfälle der Überlappungsauflösung

- **Status:** Akzeptiert
- **Datum:** 11.12.2026
- **Entscheider:** Toni
- **Ergänzt:** [ADR-0015](0015-keine-ueberlappungen.md), [ADR-0016](0016-zeit-soll-und-zeitkonto-regeln.md)

## Kontext

Bei der Umsetzung der Fachlogik in `packages/shared` (Phase 1) blieben Detailfragen offen, die App, Web und Backend gleichermaßen betreffen: wie Europe/Berlin berechnet wird, in welcher Einheit das Wochen-Soll gespeichert wird, wie laufende Einträge in Summen eingehen und wie die Auflösung von Überlappungen (ADR-0015) mit laufenden Einträgen und Teilen der Länge 0 umgeht. Außerdem passt die Sync-Regel „der früher begonnene weicht“ nicht zum manuellen Anlegen (UC-04), bei dem der neue Eintrag Vorrang haben soll.

## Entscheidung

- **Zeitzone über `Intl`:** Umrechnungen zwischen UTC und Europe/Berlin nutzen `Intl.DateTimeFormat` mit `timeZone`. Kalendertage sind Strings `YYYY-MM-DD`. Eine Ortszeit, die es wegen der Zeitumstellung nicht gibt (Ende März 02:30), wird um die Lücke nach vorn verschoben. Eine doppelte Ortszeit (Ende Oktober 02:30) gilt als ihr erstes Auftreten.
- **Soll in Minuten:** Das Wochen-Soll wird als `weekly_target_minutes` gespeichert und muss ein Vielfaches von 10 sein. So sind Tagessoll (1/5) und halbes Tagessoll immer ganze Minuten (40 h → 480/240, 38,5 h → 462/231).
- **Laufende Einträge** zählen in Tages-, Zeitraum- und Kategoriesummen bis zum übergebenen Zeitpunkt `now`. Im CSV-Export erscheinen sie nicht (UC-14).
- **Auflösung beim Sync (Ergänzung zu ADR-0015):**
  - Ein laufender Eintrag, der einen abgeschlossenen umschließt, wird geteilt. Der hintere Teil läuft weiter.
  - Teile der Länge 0 werden nicht angelegt. Beginnen zwei Einträge gleichzeitig und ist der ältere länger, beginnt er nach dem Ende des neueren, statt geteilt zu werden.
  - Bleibt von einem Eintrag nichts übrig, wird er gelöscht (Soft Delete) und in der Sync-Antwort als betroffen gemeldet.
  - Sind Start und `updated_at` gleich, entscheidet die ID, damit das Ergebnis auf allen Geräten gleich ist.
- **Manuelles Anlegen und Bearbeiten (UC-04, UC-05):** Nach Bestätigung weichen alle überlappenden Einträge dem neuen bzw. bearbeiteten Eintrag, unabhängig davon, welcher früher beginnt: kürzen, teilen oder, wenn vollständig überdeckt, löschen. Dafür gibt es in `shared` eine eigene Funktion `makeRoomFor`. Der Sync nutzt `resolveOverlaps` nach ADR-0015.

## Betrachtete Alternativen

- Datumsbibliothek (z. B. date-fns-tz, Luxon) oder `Temporal`: komfortabler, aber eine zusätzliche Abhängigkeit bzw. in Hermes (Expo) nicht sicher verfügbar.
- Wochen-Soll in Stunden mit Nachkommastellen: führt zu Bruchteilen von Minuten beim Tagessoll und zu Rundungsfragen.
- Laufende Einträge erst nach dem Stopp zählen: die Tagesansicht zeigte während der Arbeit 0 h.
- Beim manuellen Anlegen dieselbe Regel wie beim Sync: Ein nachgetragener Eintrag, der vor einem bestehenden beginnt, würde selbst gekürzt, statt den bestehenden zu kürzen. Das widerspricht UC-04.

## Konsequenzen

- Keine Abhängigkeit für Zeitzonen; Tests laufen in einer anderen Zeitzone (America/New_York), damit kein Bezug auf die lokale Uhr des Rechners unbemerkt bleibt.
- Die Einstellungen bieten Wochen-Soll-Werte in 10-Minuten-Schritten an (z. B. 38 h 30 min).
- Sync-Auflösung und manuelles Anlegen haben unterschiedliche Vorrangregeln. Das ist gewollt: Beim Sync gibt es keinen „neuen“ Eintrag, der Vorrang hätte, beim Anlegen schon.
