# Betrieb auf dem Raspberry Pi

Ein Container liefert API und Web-Frontend aus (ADR-0004, ADR-0008). Das Image wird direkt auf dem Pi gebaut, es gibt keine Registry (ADR-0020). TLS übernimmt der vorhandene Reverse Proxy.

| Datei | Zweck |
|---|---|
| `compose.yaml` (Wurzel des Repos) | Dienst `app`, Volume `data` für die Datenbank, Backup-Ordner auf dem zweiten Laufwerk |
| `docker/Dockerfile` | Multi-Stage-Build: Web-Build und Backend-Bundle, danach schlankes Laufzeit-Image (nur Bundle, Web-Build und `better-sqlite3`) mit Healthcheck |
| `docker/env.example` | Vorlage für `.env` |
| `docker/pull-backups.ps1` | Holt die Backups auf den Windows-PC (geplante Aufgabe) |

## Einrichtung auf dem Pi

Voraussetzungen: Docker mit dem Compose-Plugin, Git, ein zweites Laufwerk (z. B. USB-SSD unter `/mnt/backup`).

```sh
git clone https://github.com/code303/worktimetracker.git
cd worktimetracker

# Backup-Ordner auf dem zweiten Laufwerk, beschreibbar für den Container-Benutzer (UID 1000)
sudo mkdir -p /mnt/backup/worktimetracker
sudo chown 1000:1000 /mnt/backup/worktimetracker

cp docker/env.example .env
nano .env                       # BACKUP_PATH, ggf. WTT_BIND/WTT_PORT

docker compose up -d --build    # der erste Build lädt alle Pakete des Workspaces und dauert einige Minuten
docker compose ps               # Status muss nach ca. 20 s „healthy“ sein

# Einzigen Benutzer anlegen (fragt Name und Passwort ab); setzt später auch das Passwort neu
docker compose exec app node dist/cli.js create-user
```

Danach liegt im Backup-Ordner bereits `wtt-JJJJ-MM-TT.sqlite`: Das Backend sichert beim Start und prüft danach stündlich, ob das Backup des Tages (Berliner Datum) fehlt.

### Reverse Proxy

Der Container lauscht nur auf `127.0.0.1:3000` des Pi. Im Reverse Proxy einen Eintrag für die DuckDNS-Adresse auf `http://127.0.0.1:3000` anlegen, ohne Pfad-Präfix (die App nutzt `/` und `/api`). Der Proxy muss `X-Forwarded-For` setzen, damit das Login-Limit die echte IP sieht (`TRUST_PROXY=1`, ein Proxy davor).

Beispiel nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Beispiel Caddy: `zeit.example.duckdns.org { reverse_proxy 127.0.0.1:3000 }`

Läuft der Proxy selbst in einem Container, erreicht er `127.0.0.1` des Pi nicht. Dann in `.env` `WTT_BIND` auf die LAN-Adresse des Pi setzen und den Proxy auf `http://<Pi-IP>:3000` zeigen lassen. In diesem Fall ist der Port im Heimnetz offen; `TRUST_PROXY` dann auf die Adresse des Proxy-Containers bzw. dessen Docker-Netz setzen (z. B. `172.16.0.0/12`), damit niemand im LAN das Login-Limit mit einem gefälschten Header umgeht.

Das Sitzungs-Cookie ist `Secure`; der Login im Browser funktioniert deshalb nur über HTTPS, also über den Proxy.

### Prüfen

```sh
curl -s http://127.0.0.1:3000/api/health      # {"status":"ok","timeZone":"Europe/Berlin"}
docker compose logs -f app                     # Logs (höchstens 3 × 10 MB)
ls -l /mnt/backup/worktimetracker              # Backups
```

## Update

```sh
cd worktimetracker
git pull && docker compose up -d --build
```

Migrationen der Datenbank laufen beim Start automatisch. Alte Images räumt `docker image prune` auf.

## Backups

- Täglich eine Datei `wtt-JJJJ-MM-TT.sqlite` per `VACUUM INTO` (konsistent, auch während der Server läuft); die neuesten 30 bleiben.
- Die Datenbank selbst liegt im Docker-Volume `worktimetracker_data` (auf der SD-Karte bzw. dem Systemlaufwerk), die Backups auf dem zweiten Laufwerk.
- Der Windows-PC holt die Backups regelmäßig ab (siehe unten). Auf dem PC bleiben alle Stände erhalten; aufräumen bei Bedarf von Hand.

### Abholung auf dem Windows-PC einrichten

Einmalig in PowerShell auf dem PC:

```powershell
# 1. Eigener Schlüssel ohne Passphrase, nur für die Abholung
ssh-keygen -t ed25519 -f $HOME\.ssh\wtt_backup -N '""' -C wtt-backup
Get-Content $HOME\.ssh\wtt_backup.pub    # Inhalt für Schritt 2 kopieren
```

2. Auf dem Pi den Schlüssel in `~/.ssh/authorized_keys` eintragen, mit vorangestellter Einschränkung. Der Schlüssel darf dann nur noch SFTP und nur lesend nutzen, keine Shell, kein Port-Forwarding:

   ```
   restrict,command="/usr/lib/openssh/sftp-server -R" ssh-ed25519 AAAA… wtt-backup
   ```

3. Auf dem PC in `$HOME\.ssh\config` einen Kurznamen anlegen:

   ```
   Host wtt-backup
       HostName raspberrypi.local
       User pi
       IdentityFile ~/.ssh/wtt_backup
       IdentitiesOnly yes
   ```

   `HostName` und `User` an den Pi anpassen. Einmal `sftp wtt-backup` aufrufen, den Host-Schlüssel bestätigen, mit `ls /mnt/backup/worktimetracker` prüfen und mit `exit` beenden. `ssh wtt-backup` öffnet keine Shell: Der Aufruf startet nur den SFTP-Dienst und wartet dann; mit Strg+C abbrechen.

4. Probelauf:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File D:\data\coding\worktimetracker\docker\pull-backups.ps1 `
     -SshHost wtt-backup -RemoteDir /mnt/backup/worktimetracker -Target D:\Backups\worktimetracker
   ```

   Das Skript lädt nur fehlende Dateien, schreibt jeden Lauf nach `pull-backups.log` und die Uhrzeit der letzten erfolgreichen Abholung nach `last-pull.txt` im Zielordner. Ist das neueste Backup auf dem Pi älter als zwei Tage, warnt es und endet mit Code 2.

5. Geplante Aufgabe anlegen (bei der Anmeldung und täglich um 12:00; verpasste Läufe werden nachgeholt, sobald der PC läuft):

   ```powershell
   $script = 'D:\data\coding\worktimetracker\docker\pull-backups.ps1'
   $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ("-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" " +
     '-SshHost wtt-backup -RemoteDir /mnt/backup/worktimetracker -Target D:\Backups\worktimetracker')
   $logon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
   $logon.Delay = 'PT2M'
   $daily = New-ScheduledTaskTrigger -Daily -At 12:00
   $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
   Register-ScheduledTask -TaskName 'WorkTimeTracker Backups abholen' -Action $action -Trigger $logon, $daily -Settings $settings
   ```

   Ergebnis des letzten Laufs: Aufgabenplanung → „WorkTimeTracker Backups abholen“ (Ergebnis 0 = in Ordnung, 1 = Fehler, 2 = Backup veraltet) oder `last-pull.txt`.

## Wiederherstellen

### Auf dem Pi

```sh
cd worktimetracker
docker compose stop app
# Aktuellen Stand sichern, dann das gewünschte Backup einspielen. Die WAL-Dateien müssen weg,
# sonst würden alte Änderungen auf das eingespielte Backup angewendet.
docker compose run --rm --no-deps app sh -c '
  mkdir -p /data/vor-restore && cp /data/wtt.sqlite* /data/vor-restore/ &&
  cp /backup/wtt-2026-12-13.sqlite /data/wtt.sqlite &&
  rm -f /data/wtt.sqlite-wal /data/wtt.sqlite-shm'
docker compose start app
```

Danach gilt der Stand des Backups; was seitdem auf dem Server gespeichert wurde, fehlt. Sitzungen, die nach dem Backup entstanden sind, gelten nicht mehr.

In der App anschließend **Abmelden und neu anmelden**: Beim Abmelden versucht sie, noch nicht synchronisierte Änderungen hochzuladen (gilt ihre Sitzung nach der Wiederherstellung nicht mehr, warnt sie vor dem Verlust), beim Anmelden holt sie den Stand des Servers vollständig neu. Ohne diesen Schritt passt ihr Sync-Cursor nicht zum wiederhergestellten Server (ADR-0018), und neue Änderungen kämen erst verspätet an.

Kommt das Backup vom PC, die Datei vorher per `scp` in den Backup-Ordner auf dem Pi kopieren.

### Probe auf dem PC

Ein abgeholtes Backup lässt sich ohne den Pi prüfen. Eine Kopie verwenden, nicht das Original:

```powershell
Copy-Item D:\Backups\worktimetracker\wtt-2026-12-13.sqlite $env:TEMP\wtt-restore.sqlite
cd D:\data\coding\worktimetracker
$env:DATABASE_PATH = "$env:TEMP\wtt-restore.sqlite"; pnpm dev
```

Dann http://localhost:5173 öffnen, mit den Zugangsdaten vom Pi anmelden und Einträge, Report und Zeitkonto ansehen.

## Fehlersuche

| Problem | Ursache und Abhilfe |
|---|---|
| `BACKUP_PATH in .env setzen` beim Start | `.env` fehlt oder `BACKUP_PATH` ist leer |
| Log „Backup fehlgeschlagen“, `EACCES` | Backup-Ordner gehört nicht UID 1000: `sudo chown 1000:1000 <Ordner>` |
| Login im Browser scheitert ohne Fehlermeldung | Aufruf über HTTP statt über den Proxy mit HTTPS (Cookie ist `Secure`) |
| Alle Logins melden „zu viele Versuche“ | `TRUST_PROXY` passt nicht zum Proxy; alle Anfragen erscheinen mit derselben IP |
| `create-user` meldet „braucht ein Terminal“ | Mit `docker compose exec` (nicht `-T`) in einem interaktiven Terminal aufrufen |
