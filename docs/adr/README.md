# Architecture Decision Records

| Nr. | Titel | Status |
|---|---|---|
| 0001 | [Architekturentscheidungen als ADRs festhalten](0001-adrs-verwenden.md) | Akzeptiert |
| 0002 | [TypeScript-Monorepo mit gemeinsamem Paket `shared`](0002-typescript-monorepo.md) | Akzeptiert |
| 0003 | [Android-App mit React Native und Expo](0003-android-react-native-expo.md) | Akzeptiert |
| 0004 | [Web-Frontend mit React, nur online, vom Backend ausgeliefert](0004-web-react-vom-backend-ausgeliefert.md) | Akzeptiert |
| 0005 | [Backend mit Node.js und Fastify](0005-backend-node-fastify.md) | Akzeptiert |
| 0006 | [SQLite als einzige Datenbank](0006-sqlite-als-datenbank.md) | Akzeptiert |
| 0007 | [Offline-first-App mit Synchronisation nach „Last Write Wins“](0007-offline-first-sync-last-write-wins.md) | Akzeptiert, ergänzt durch 0015 |
| 0008 | [Betrieb auf Raspberry Pi 5 in Docker hinter vorhandenem Reverse Proxy](0008-self-hosting-raspberry-pi-docker.md) | Akzeptiert |
| 0009 | [Anmeldung mit Passwort, Passkeys später](0009-authentifizierung-passwort-passkeys-spaeter.md) | Akzeptiert |
| 0010 | [Erinnerung „vergessen zu stoppen“ als lokale Benachrichtigung](0010-lokale-erinnerungen.md) | Akzeptiert |
| 0011 | [APK lokal mit Android Studio bauen und per Sideloading verteilen](0011-apk-lokal-bauen-sideloading.md) | Akzeptiert |
| 0012 | [Zeitzone, Kalender- und Feiertagsregeln zentral in `shared`](0012-zeit-und-kalenderregeln.md) | Ersetzt durch 0016 |
| 0013 | [CSV-Export im Backend mit Excel-kompatiblem Format](0013-csv-export-format.md) | Ersetzt durch 0017 |
| 0014 | [Bewusst nicht umgesetzt: Jira-Anbindung, Änderungshistorie, Mehrbenutzer](0014-bewusste-auslassungen.md) | Akzeptiert |
| 0015 | [Keine überlappenden Einträge, Auflösung beim Sync durch Kürzen und Teilen](0015-keine-ueberlappungen.md) | Akzeptiert |
| 0016 | [Zeit-, Soll-, Feiertags- und Zeitkontoregeln zentral in `shared`](0016-zeit-soll-und-zeitkonto-regeln.md) | Akzeptiert |
| 0017 | [CSV-Export im Backend mit Excel-kompatiblem Format und Jira-Spalte](0017-csv-export-format-mit-jira-spalte.md) | Akzeptiert |

Vorlage für neue ADRs: Status, Datum, Entscheider, Kontext, Entscheidung, Betrachtete Alternativen, Konsequenzen.

