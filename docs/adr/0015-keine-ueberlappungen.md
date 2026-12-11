# ADR-0015: Keine überlappenden Einträge, Auflösung beim Sync durch Kürzen und Teilen

- **Status:** Akzeptiert
- **Datum:** 10.12.2026
- **Entscheider:** Toni
- **Ergänzt:** ADR-0007
- **Ergänzt durch:** [ADR-0021](0021-zeitberechnung-und-ueberlappungs-randfaelle.md) (Randfälle der Auflösung, Vorrang beim manuellen Anlegen)

## Kontext

Überlappende Einträge machen Summen mehrdeutig: Zeit würde doppelt gezählt, und im Report nach Kategorie (UC-13) wäre unklar, welcher Kategorie sie gehört. Das Verbot lässt sich auf einem Gerät prüfen, aber nicht über Geräte hinweg: Offline in der App und parallel im Web erfasste Einträge können sich nach dem Sync überlappen. Außerdem können so zwei laufende Einträge entstehen, obwohl immer höchstens einer laufen soll. „Last Write Wins“ (ADR-0007) hilft hier nicht, weil es verschiedene Datensätze sind.

## Entscheidung

1. Einträge dürfen sich nie überlappen, auch Pausen nicht. Es läuft höchstens ein Eintrag.
2. Beim Anlegen oder Bearbeiten wird ein überlappender Eintrag abgelehnt. Die App bzw. das Web bietet an, den bestehenden Eintrag zu kürzen oder zu teilen, und ändert ihn erst nach Bestätigung. Eine nachgetragene Pause innerhalb eines Arbeitseintrags teilt diesen.
3. Beim Sync löst der Server Überlappungen nach der Last-Write-Wins-Regel automatisch auf:
   - Laufen zwei Einträge, wird der früher gestartete mit Ende = Start des späteren beendet.
   - Überlappen sich zwei Einträge, wird der früher begonnene bis zum Start des späteren gekürzt.
   - Liegt ein Eintrag vollständig in einem anderen, wird der äußere geteilt (neuer Eintrag mit neuer UUID für den hinteren Teil).
   - Bei gleichem Start gilt der zuletzt gespeicherte (`updated_at`) als der spätere.
4. Die Sync-Antwort nennt die gekürzten oder geteilten Einträge; die App zeigt dazu einen Hinweis.

## Betrachtete Alternativen

- Überlappung mit Hinweis erlauben und die Zeit nur einmal zählen: weniger Eingriffe, aber Kategoriesummen wären nicht eindeutig.
- Pausen dürfen in Arbeitseinträgen liegen und ziehen ab: bequemer beim Nachtragen, aber zwei Arten von Überlappung und eine Netto-Dauer im CSV.
- Überlappungen nach dem Sync nur markieren und manuell lösen lassen: kein automatischer Eingriff, aber falsche Summen bis zur Auflösung.
- Sync lehnt kollidierende Einträge ab: Daten blieben in der App hängen.

## Konsequenzen

- Die Dauer eines Eintrags ist immer Ende minus Beginn; Summen und CSV sind eindeutig.
- Die Prüf- und Auflöselogik liegt in `shared` und wird in App, Web und Backend gleich verwendet und mit Unit-Tests abgesichert.
- Der Sync kann Einträge verändern oder neue anlegen; der Hinweis macht das sichtbar.
