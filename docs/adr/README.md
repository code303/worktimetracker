# Architecture Decision Records

| Nr. | Titel | Status |
|---|---|---|
| 0001 | [Architekturentscheidungen als ADRs festhalten](0001-adrs-verwenden.md) | Akzeptiert |
| 0002 | [TypeScript-Monorepo mit gemeinsamem Paket `shared`](0002-typescript-monorepo.md) | Akzeptiert, ergänzt durch 0022 |
| 0003 | [Android-App mit React Native und Expo](0003-android-react-native-expo.md) | Akzeptiert |
| 0004 | [Web-Frontend mit React, nur online, vom Backend ausgeliefert](0004-web-react-vom-backend-ausgeliefert.md) | Akzeptiert, ergänzt durch 0023 |
| 0005 | [Backend mit Node.js und Fastify](0005-backend-node-fastify.md) | Akzeptiert |
| 0006 | [SQLite als einzige Datenbank](0006-sqlite-als-datenbank.md) | Akzeptiert, ergänzt durch 0020 |
| 0007 | [Offline-first-App mit Synchronisation nach „Last Write Wins“](0007-offline-first-sync-last-write-wins.md) | Akzeptiert, ergänzt durch 0015, 0018 |
| 0008 | [Betrieb auf Raspberry Pi 5 in Docker hinter vorhandenem Reverse Proxy](0008-self-hosting-raspberry-pi-docker.md) | Akzeptiert, ergänzt durch 0020 |
| 0009 | [Anmeldung mit Passwort, Passkeys später](0009-authentifizierung-passwort-passkeys-spaeter.md) | Akzeptiert, ergänzt durch 0020 |
| 0010 | [Erinnerung „vergessen zu stoppen“ als lokale Benachrichtigung](0010-lokale-erinnerungen.md) | Akzeptiert |
| 0011 | [APK lokal mit Android Studio bauen und per Sideloading verteilen](0011-apk-lokal-bauen-sideloading.md) | Akzeptiert, ergänzt durch 0022 |
| 0012 | [Zeitzone, Kalender- und Feiertagsregeln zentral in `shared`](0012-zeit-und-kalenderregeln.md) | Ersetzt durch 0016 |
| 0013 | [CSV-Export im Backend mit Excel-kompatiblem Format](0013-csv-export-format.md) | Ersetzt durch 0017 |
| 0014 | [Bewusst nicht umgesetzt: Jira-Anbindung, Änderungshistorie, Mehrbenutzer](0014-bewusste-auslassungen.md) | Akzeptiert |
| 0015 | [Keine überlappenden Einträge, Auflösung beim Sync durch Kürzen und Teilen](0015-keine-ueberlappungen.md) | Akzeptiert, ergänzt durch 0021 |
| 0016 | [Zeit-, Soll-, Feiertags- und Zeitkontoregeln zentral in `shared`](0016-zeit-soll-und-zeitkonto-regeln.md) | Akzeptiert, ergänzt durch 0019, 0021 |
| 0017 | [CSV-Export im Backend mit Excel-kompatiblem Format und Jira-Spalte](0017-csv-export-format-mit-jira-spalte.md) | Akzeptiert |
| 0018 | [Sync-Cursor als Server-Revision, Sync beim Öffnen und per Knopf](0018-sync-cursor-und-ausloeser.md) | Akzeptiert |
| 0019 | [Soll ab Montag, Gutschriften höchstens ein Tagessoll, Zeitkonto bis gestern](0019-soll-ab-montag-gutschrift-deckel-zeitkonto-bis-gestern.md) | Akzeptiert |
| 0020 | [Image-Build auf dem Pi, Backup im Backend mit Abholung durch den PC, Benutzer per CLI](0020-betrieb-build-backup-benutzer.md) | Akzeptiert, ergänzt durch 0023 |
| 0021 | [Zeitberechnung ohne Datumsbibliothek, Soll in Minuten, Randfälle der Überlappungsauflösung](0021-zeitberechnung-und-ueberlappungs-randfaelle.md) | Akzeptiert |
| 0022 | [Flaches `node_modules` (pnpm „hoisted“) wegen des Windows-Pfadlimits](0022-flaches-node-modules-wegen-windows-pfadlimit.md) | Akzeptiert |
| 0023 | [Backend als esbuild-Bundle, Web über `@fastify/static`, Backup-Abholung per Nur-Lese-SFTP](0023-produktions-build-und-backup-abholung.md) | Akzeptiert |

Vorlage für neue ADRs: Status, Datum, Entscheider, Kontext, Entscheidung, Betrachtete Alternativen, Konsequenzen.

