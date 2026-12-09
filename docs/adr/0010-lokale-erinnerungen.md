# ADR-0010: Erinnerung „vergessen zu stoppen“ als lokale Benachrichtigung

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Die App soll erinnern, wenn ein Eintrag zu lange läuft. Das muss auch offline funktionieren. Ein Push-Dienst würde Google-Dienste (FCM) und einen Cloud-Anteil erfordern.

## Entscheidung

Beim Start eines Eintrags plant die App lokale Benachrichtigungen (Standard: nach 10 h und um 19:00 Uhr, einstellbar). Beim Stopp oder Wechsel werden sie gelöscht.

## Betrachtete Alternativen

- Server-Push über Firebase Cloud Messaging: braucht Cloud-Dienst und Netz.
- Hintergrundprüfung im Backend: wirkt nicht, wenn das Handy offline ist.

## Konsequenzen

- Kein Server-Anteil, funktioniert offline.
- Wird ein Eintrag im Web gestartet, erinnert die App erst nach dem nächsten Sync.
- Android-Akkuoptimierung kann Benachrichtigungen verzögern; die App weist darauf hin.
