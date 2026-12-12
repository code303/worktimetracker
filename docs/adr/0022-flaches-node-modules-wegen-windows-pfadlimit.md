# ADR-0022: Flaches `node_modules` (pnpm „hoisted“) wegen des Windows-Pfadlimits

- **Status:** Akzeptiert
- **Datum:** 12.12.2026
- **Entscheider:** Toni
- **Ergänzt:** [ADR-0002](0002-typescript-monorepo.md), [ADR-0011](0011-apk-lokal-bauen-sideloading.md)

## Kontext

Die APK wird lokal unter Windows gebaut (ADR-0011). Der native Teil von Expo (`expo-modules-core`) wird dabei mit CMake und ninja kompiliert. pnpm legt Pakete standardmäßig verschachtelt ab, z. B. unter `node_modules/.pnpm/expo-modules-core@<version>_<hash>/node_modules/expo-modules-core/`. Zusammen mit den Build-Ordnern von CMake wurden die Pfade über 330 Zeichen lang. ninja bricht dann mit „build.ninja still dirty after 100 tries“ ab, weil Windows-Programme ohne Langpfad-Unterstützung höchstens 260 Zeichen verarbeiten.

## Entscheidung

- **Flaches `node_modules`:** In `pnpm-workspace.yaml` steht `nodeLinker: hoisted`. pnpm legt die Pakete dann wie npm flach in das `node_modules` im Wurzelverzeichnis. Die Einstellung gilt für den ganzen Workspace, weil pnpm sie nicht je Paket erlaubt.
- **Programme über `pnpm exec`:** Ausführbare Dateien wie `expo`, `vitest` und `tsc` liegen nur noch in `node_modules/.bin` im Wurzelverzeichnis. Sie werden mit `pnpm exec …` oder über die Skripte in `package.json` aufgerufen.
- **Eine React-Version im Workspace:** Beim flachen Layout gibt es nur noch ein `react` im Wurzelverzeichnis. Expo gibt die React-Version vor. Deshalb sind `react` und `react-dom` im Web exakt auf dieselbe Version gepinnt wie in der App (derzeit 19.3.0). Abweichende Versionen von `react` und `react-dom` führen zur Laufzeit zu einem Fehler. Bei einem Expo-Update werden beide Pins gemeinsam angehoben.

## Betrachtete Alternativen

- **`virtualStoreDirMaxLength` verkürzen:** Das wurde mit 40 und 34 Zeichen ausprobiert. Die Pfade blieben trotzdem zu lang, weil der größte Teil aus den CMake-Ordnern stammt.
- **Lange Pfade in Windows freischalten (Registry `LongPathsEnabled`):** Das ändert eine Systemeinstellung. Es hilft nur Programmen, die Langpfade selbst unterstützen, und das gilt nicht für alle Werkzeuge der Android-Kette.
- **Repository in einen kürzeren Pfad verschieben** oder ein Laufwerk per `subst` abbilden: Der Pfad `D:\data\coding\worktimetracker` ist schon kurz. Die Lösung hinge außerdem davon ab, wo das Repository liegt.
- **App außerhalb des Workspaces führen:** Dann könnte die App `@wtt/shared` nicht direkt nutzen. Das widerspricht ADR-0002.

## Konsequenzen

- Der Android-Build läuft unter Windows ohne Änderungen am System.
- Pakete können Abhängigkeiten nutzen, die sie nicht selbst deklarieren. Diesen Schutz der strikten pnpm-Struktur gibt das Projekt auf. Lint, Typprüfung und Tests in der CI fangen das nur teilweise ab.
- Web und App müssen dieselbe React-Version verwenden.
