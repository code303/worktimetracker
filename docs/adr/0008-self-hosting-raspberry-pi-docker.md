# ADR-0008: Betrieb auf Raspberry Pi 5 in Docker hinter vorhandenem Reverse Proxy

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni
- **Ergänzt durch:** [ADR-0020](0020-betrieb-build-backup-benutzer.md) (Image-Build, Backup, Benutzer anlegen)

## Kontext

Die Daten sollen beim Nutzer bleiben, ohne Cloud-Dienste. Toni betreibt zu Hause einen Raspberry Pi 5 mit Docker, DuckDNS und einem Reverse Proxy, der TLS terminiert.

## Entscheidung

Das Backend (inkl. Web-Frontend) läuft als ein Docker-Container (Image für `linux/arm64`, Multi-Stage-Build) per docker-compose. Der Container spricht intern nur HTTP; der vorhandene Reverse Proxy übernimmt HTTPS. Die Datenbank wird täglich per Skript gesichert.

## Betrachtete Alternativen

- Cloud-Hosting (VPS, PaaS): widerspricht dem Wunsch nach eigener Hardware.
- Eigenes TLS im Container: doppelt zum vorhandenen Proxy.

## Konsequenzen

- Keine laufenden Kosten, volle Datenhoheit.
- Verfügbarkeit hängt vom Heimnetz und Pi ab; die App überbrückt Ausfälle offline.
- Backup auf ein zweites Medium ist Pflicht (SD-Karten-Ausfall).
