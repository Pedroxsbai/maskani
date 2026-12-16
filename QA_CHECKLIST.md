# MASKANI feature module — QA record

## Automated checks completed

- 27 JavaScript files parsed/transpiled with the installed TypeScript JSX parser: **passed**.
- Relative JavaScript imports and static local `require()` asset paths: **passed**.
- Local assets are bundled in the project: **passed**.
- ZIP integrity check: run after packaging.

## Not verified in this environment

- `npm install` did not complete before the environment timeout.
- The app could therefore not be launched inside Expo Go here.
- Pixel-level screenshot comparison against an actual running Expo Go screen has not been completed.

## Manual visual verification on the target phone

1. Run `npm install` and `npx expo start`.
2. Open the app in Expo Go and compare Favorites (screen 10) against the team's sheet.
3. Open Profile (screen 15), then settings (screen 16), and compare both.
4. Long-press the Profile bottom tab to open Admin reports (screen 23).
5. Tap the person icon in the admin header to open Users (screen 24).
6. Capture the five screens at the same device and display scaling as the design reference. Compare safe areas/status bar separately because those are OS/device-controlled.


## Expo SDK 58 compatibility update

- `expo` configured as `~58.0.0`
- `react` configured as `19.3.0`
- `react-native` configured as `0.88.0`
- `expo-font` configured as `~58.0.12`
- `expo-status-bar` configured as `~58.0.5`
- `app.json` does not pin a separate `sdkVersion` field
- Run `npx expo install --fix` and `npx expo-doctor` after `npm install` on the developer machine. Runtime launch is not verified in this packaging environment.


## SDK 58 launch blockers corrected (2026-12-02)

- [x] Add `babel-preset-expo` as an explicit devDependency so `babel.config.js` resolves its preset.
- [x] Align `expo` to `~58.1.0` and `react-native` to `0.88.1`, matching the compatibility versions reported by `expo install --fix`.
- [x] Remove the legacy `expo.splash` property rejected by the SDK 58 app config schema.
- [ ] Run a clean npm install on the developer machine.
- [ ] Confirm `npx expo-doctor` passes all checks.
- [ ] Confirm `npx expo start --clear` bundles and opens in Expo Go.
