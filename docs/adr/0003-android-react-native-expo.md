# ADR-0003: Android-App mit React Native und Expo

- **Status:** Akzeptiert
- **Datum:** 09.12.2026
- **Entscheider:** Toni

## Kontext

Gefordert ist eine eigenständige Android-App mit einfacher Bedienung, Offline-Fähigkeit und lokalen Benachrichtigungen. Toni wollte App und Web getrennt umsetzen, kennt aber kein Kotlin.

## Entscheidung

Die Android-App wird mit React Native auf Basis von Expo (aktuelles SDK, Stand Dezember 2026: SDK 58) gebaut. Genutzt werden u. a. `expo-sqlite`, `expo-notifications`, `expo-secure-store`, `expo-sharing`.

## Betrachtete Alternativen

- Kotlin mit Jetpack Compose: bestes natives Ergebnis, aber Sprache, die Toni nicht beherrscht.
- Flutter für App und Web: eine UI-Codebasis, aber Dart statt TypeScript und widerspricht dem Wunsch nach React im Web.
- PWA statt App: Benachrichtigungen und Offline-Speicher auf Android weniger zuverlässig.

## Konsequenzen

- Typen und Logik aus `shared` sind direkt nutzbar.
- UI-Komponenten werden nicht mit dem Web geteilt (React Native vs. React DOM).
- Expo-SDK-Upgrades müssen regelmäßig nachgezogen werden.
