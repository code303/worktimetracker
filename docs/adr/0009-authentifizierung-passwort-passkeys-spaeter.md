# ADR-0009: Anmeldung mit Passwort, Passkeys später

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni
- **Ergänzt durch:** [ADR-0020](0020-betrieb-build-backup-benutzer.md) (Image-Build, Backup, Benutzer anlegen)

## Kontext

Der Dienst ist über DuckDNS aus dem Internet erreichbar und muss geschützt sein. Es gibt nur einen Nutzer. Toni wünscht zunächst einen einfachen Passwort-Login und später Passkeys.

## Entscheidung

Login mit Benutzername und Passwort (Hash mit scrypt aus `node:crypto`), Login-Versuche werden begrenzt. Im Web gilt eine Sitzung als httpOnly-Cookie, in der App ein langlebiges Token in `expo-secure-store`. Das Sitzungsmodell ist so gebaut, dass Passkeys (WebAuthn) später als zweite Methode ergänzt werden können.

## Betrachtete Alternativen

- Nur Reverse-Proxy-Schutz (Basic Auth): unpraktisch in der App, kein sauberes Abmelden.
- Externer Identity Provider (z. B. Authelia, Keycloak): zu viel Aufwand für einen Nutzer.
- Sofort Passkeys: höherer Anfangsaufwand, in Release 1.2 geplant.

## Konsequenzen

- Kein Registrierungsprozess; der Nutzer wird bei der Einrichtung angelegt.
- Die App bleibt dauerhaft angemeldet, damit die Erfassung schnell bleibt.
