# ADR-0020: Image-Build auf dem Pi, Backup im Backend mit Abholung durch den PC, Benutzer per CLI

- **Status:** Akzeptiert
- **Datum:** 11.12.2026
- **Entscheider:** Toni
- **Ergänzt:** ADR-0006, ADR-0008, ADR-0009
- **Ergänzt durch:** [ADR-0023](0023-produktions-build-und-backup-abholung.md) (Bundle, Web-Auslieferung, Nur-Lese-SFTP)

## Kontext

ADR-0008 verlangt ein arm64-Image und eine tägliche Sicherung „per Skript“. ADR-0006 nennt `sqlite3 .backup`, ADR-0009 sagt, der Benutzer werde „bei der Einrichtung angelegt“. Offen war, wo das Image gebaut wird (`better-sqlite3` ist ein natives Modul), wie und wohin gesichert wird und wie der einzige Benutzer entsteht. Nach N-06 dürfen keine Cloud-Dienste von Drittanbietern genutzt werden.

## Entscheidung

- **Image-Build:** Das Image wird direkt auf dem Raspberry Pi gebaut (Repo klonen, `docker compose build`). Es gibt keine Registry und keinen Cross-Build.
- **Backup:** Das Backend erstellt täglich mit `VACUUM INTO` eine konsistente Kopie der Datenbank in einem zweiten Volume, das auf einem anderen Laufwerk als die Datenbank liegt. Es behält die letzten 30 Stände. Auf dem Pi ist dafür kein `sqlite3` und kein Cronjob nötig.
- **Externe Kopie:** Eine geplante Aufgabe auf Tonis Windows-PC holt die Backups regelmäßig per SSH (`scp` bzw. `rsync`) vom Pi ab. Das geschieht, sobald der PC läuft; ein nur lesender SSH-Schlüssel genügt.
- **Benutzer:** Ein CLI-Befehl im Container (z. B. `docker compose exec app node dist/cli.js create-user`) fragt Benutzername und Passwort interaktiv ab. Er legt den Benutzer an oder setzt das Passwort neu. Es gibt keine Passwörter in Umgebungsvariablen und keine Setup-Seite im Web.

## Betrachtete Alternativen

- Cross-Build mit `docker buildx` und QEMU auf Windows: langsam und fehleranfällig bei nativen Modulen.
- Build in GitHub Actions mit Push nach GHCR: bequem, aber das Image läge bei einem Drittanbieter.
- Host-Cronjob mit `sqlite3 .backup`: zusätzliche Pakete und Konfiguration außerhalb des Containers.
- Backup auf Google Drive: widerspricht N-06 (eigene Hardware), verworfen.
- Backup auf ein NAS, vom Pi aus geschoben: kein NAS vorgesehen.
- Benutzer über Umgebungsvariablen oder eine Setup-Seite beim ersten Aufruf: das Passwort stünde im Klartext in der Konfiguration bzw. die Seite wäre aus dem Internet erreichbar.

## Konsequenzen

- Updates auf dem Pi: `git pull && docker compose up -d --build`.
- Die Backup-Logik ist Teil des Backends und testbar (Zeitplan, Aufräumen nach 30 Ständen).
- Die externe Kopie hängt davon ab, dass der PC regelmäßig läuft; der Zeitpunkt der letzten Abholung ist am PC sichtbar.
- Wiederherstellung: Container stoppen, Backup-Datei an die Stelle der Datenbank kopieren, Container starten.
- Ein vergessenes Passwort wird mit demselben CLI-Befehl neu gesetzt.
