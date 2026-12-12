# Android-App

Expo-App (SDK 58, ADR-0003), offline-first: Sie liest und schreibt immer in ihre lokale SQLite-Datenbank und gleicht sich mit dem Backend ab (ADR-0007, ADR-0018). Die Fachlogik (Summen, Soll, Zeitkonto, Feiertage, Überlappungen, Erinnerungszeiten) kommt aus `@wtt/shared`.

## Was die App kann

| Bereich | Inhalt | UC |
|---|---|---|
| Tag (Start) | Kategorie antippen → zuletzt benutzten Titel antippen = läuft; großer Stopp-Knopf; Summen und Zeitkonto live; Einträge bearbeiten/löschen; Urlaub/Krank | 01–09, 11 |
| Report | Woche/Monat aus den lokalen Daten, Tage, Kategorien | 09, 12, 13 |
| Export | CSV vom Backend laden und über Android teilen (braucht Verbindung) | 14 |
| Sync | Beim Öffnen, bei Rückkehr in den Vordergrund und per Knopf; Anzeige offener Änderungen; Hinweis bei angepassten Einträgen und falscher Handyuhr | 15, 16 |
| Anmelden | Server-Adresse, Benutzer, Passwort; Token bleibt gespeichert; Abmelden synchronisiert vorher | 17 |
| Erinnerung | Lokale Benachrichtigung nach der eingestellten Dauer bzw. Uhrzeit, mit „Jetzt stoppen“ und „Endzeit wählen“ | 19 |

Soll-Stunden, Startsaldo und Erinnerungsschwellen werden im Web eingestellt und per Sync übernommen.

## Aufbau

```
src/db/          SqlDb-Schnittstelle, expo-sqlite-Adapter, Migrationen (Tabelle records mit dirty-Markierung)
src/store/       LocalStore: alle Lese- und Schreibzugriffe
src/sync/        API-Client (Bearer-Token) und syncOnce
src/reminders/   Planung der Erinnerungen und expo-notifications
src/screens/     Login, Tag, Eintragsformular, Report, Export, Mehr
src/state/       App-Kontext für die Screens (Store, Sync-Status, Abmelden)
src/ui/          Farben, Knöpfe, Felder, Hinweise
```

## Tests

`pnpm --filter @wtt/android test`: Vitest in Node. Store, Sync (gegen einen Fake-Server mit Last Write Wins) und Erinnerungen laufen über einen better-sqlite3-Adapter mit echtem SQL. Die Oberfläche wird im Emulator geprüft.

## Entwicklung mit dem Emulator

Voraussetzungen: Android Studio (bringt JDK und SDK mit) und ein virtuelles Gerät (AVD), z. B. über den Geräte-Manager von Android Studio.

```powershell
$env:JAVA_HOME = 'D:\Program Files\AndroidStudio\jbr'   # Pfad zur Android-Studio-Installation
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
pnpm --filter @wtt/backend dev                          # Backend auf Port 3000
cd apps/android
pnpm exec expo run:android                              # Prebuild, Debug-Build, Installation, Metro
```

Server-Adresse im Emulator: `http://10.0.2.2:3000` (der Rechner, auf dem der Emulator läuft). Unverschlüsseltes `http://` erlaubt nur der Debug-Build; die Release-APK akzeptiert ausschließlich `https://`.

Der Ordner `android/` entsteht beim Prebuild und ist nicht im Repository.

Der Workspace nutzt ein flaches `node_modules` (`nodeLinker: hoisted`, ADR-0022), sonst scheitert der native Build unter Windows am Pfadlimit von 260 Zeichen. Programme wie `expo` liegen deshalb nur in `node_modules/.bin` im Wurzelverzeichnis; aufrufen mit `pnpm exec …`.

## Release-APK bauen (ADR-0011)

1. **Signaturschlüssel einmalig erzeugen** und sicher außerhalb des Repositorys aufbewahren (z. B. im Passwortmanager mit Backup). Geht er verloren, lässt sich die App nur nach Deinstallation aktualisieren.
   ```powershell
   & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -storetype PKCS12 -keystore D:\geheim\wtt-release.keystore -alias wtt -keyalg RSA -keysize 4096 -validity 36500
   ```
2. **Zugangsdaten** in `%USERPROFILE%\.gradle\gradle.properties` eintragen (liegt nicht im Repository):
   ```properties
   WTT_UPLOAD_STORE_FILE=D:/geheim/wtt-release.keystore
   WTT_UPLOAD_KEY_ALIAS=wtt
   WTT_UPLOAD_STORE_PASSWORD=…
   WTT_UPLOAD_KEY_PASSWORD=…
   ```
3. **Prebuild und Build:**
   ```powershell
   cd apps/android
   pnpm exec expo prebuild --platform android --clean
   ```
   In `android/app/build.gradle` unter `signingConfigs` einen Block `release` mit den vier Werten oben ergänzen und ihn in `buildTypes.release.signingConfig` statt `signingConfigs.debug` verwenden. Danach:
   ```powershell
   cd android
   .\gradlew.bat assembleRelease
   ```
   Ergebnis: `android/app/build/outputs/apk/release/app-release.apk`.
4. **Installieren:** per USB mit aktiviertem USB-Debugging `adb install -r app-release.apk` oder die Datei aufs Handy kopieren und öffnen. `-r` behält die lokalen Daten bei einem Update.

Nach der Installation: Akkuoptimierung für WorkTimeTracker ausschalten, damit Erinnerungen pünktlich kommen (ADR-0010).
