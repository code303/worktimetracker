# ADR-0011: APK lokal mit Android Studio bauen und per Sideloading verteilen

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Die App wird nur von Toni genutzt. Eine Veröffentlichung im Play Store ist nicht nötig. Toni möchte keinen Cloud-Build-Dienst nutzen.

## Entscheidung

Die APK wird lokal gebaut (`npx expo prebuild --platform android`, dann Gradle `assembleRelease`) mit Android Studio bzw. Android SDK und JDK. Sie wird per USB (`adb install`) oder Dateiübertragung installiert. Ein eigener Signaturschlüssel wird einmal erzeugt und sicher aufbewahrt.

## Betrachtete Alternativen

- Expo EAS Build (Cloud): bequemer, aber Cloud-Dienst und Konto nötig.
- Google Play (auch interner Test): Entwicklerkonto und Prüfprozess ohne Nutzen.

## Konsequenzen

- Volle Kontrolle, keine Drittanbieter.
- Android-Werkzeuge müssen lokal installiert sein.
- Geht der Signaturschlüssel verloren, ist ein Update nur nach Deinstallation möglich (Datenverlust lokal, Server-Daten bleiben).
