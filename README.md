# MASKANI — Favorites, Profile & Moderation

A modular Expo Go module for the MASKANI team project. The supplied team mockups are the visual source of truth for these five screens. The implementation keeps the same French labels, sample content, green/navy palette, local property photos, user portraits, cards, navigation and admin layouts.

## Reference screens reproduced

| Feature in this module | Team reference | Included pages |
|---|---|---|
| Favorites | `02 · Trouver et visiter`, screen **10 · Favoris** | Saved listing cards, heart action, saved count, five-item user navigation |
| Profile | `03 · Échanges et propriétaire`, screens **15 · Profil** and **16 · Paramètres et profil** | Profile overview, owner mode switch, profile settings, personal information, language and notification preference |
| Moderation | `04 · Publication et modération`, screens **23 · Administration · Annonces et signalements** and **24 · Administration · Utilisateurs** | Listings/reports tabs, report detail, reject/hide actions, user search, suspension details, restore/suspend actions |

The listing photos, profile portrait and moderation avatars are bundled locally. The initial profile data and moderation fixtures use the names, property titles, prices and dates shown in the team reference sheets. No external image URLs are required.

## Run in Expo Go

Requirements: Node.js 22.13 or newer on the 22.x line (or a supported 24.x release), npm, and Expo Go on the phone. The project package versions are aligned to the current SDK 58.1 dependency line. The Babel preset is explicitly included as a development dependency, and the obsolete `expo.splash` config field has been removed because SDK 58 rejects that legacy field.

```bash
npm install
npx expo install --fix
npx expo-doctor
npx expo start --clear
```

Scan the QR code using Expo Go. For a network connection issue:

```bash
npx expo start --tunnel
```

The project is configured for Expo SDK 58.1, React Native 0.88.1, React 19.3, `babel-preset-expo`, `@expo/vector-icons`, and AsyncStorage. SDK 58 is required for the current Expo Go app in the App Store / Play Store. The code has been syntax-transpiled and all relative JavaScript imports/local asset paths have been checked. The current environment could not complete `npm install`, so a live Expo Go runtime screenshot comparison is still required on your device before claiming pixel-perfect rendering.

## How to demonstrate the assigned features

1. **Favorites:** the app opens on `Favoris`, with four saved listings. Tap a red heart to remove a listing. The heading count updates, and the empty state appears when all items are removed.
2. **Profile:** tap `Profil` in the bottom navigation. Toggle `Mode propriétaire`. Tap `Modifier le profil` or the gear icon to open `Paramètres et profil`, edit the name/e-mail/phone, toggle notifications and save.
3. **Moderation — reports/listings:** from any user page, press and hold the `Profil` item in the bottom navigation for about half a second. The admin screen opens on `Signalements`, with the three report cards visible and the first report selected as in screen 23. Select a report, then reject it or hide its listing. The `Annonces` tab also allows an admin to hide or restore a listing.
4. **Moderation — users:** tap the person icon at the top-right of the admin header. Screen 24 opens with the four reference users and Karim selected. Search/select a user, edit the suspension reason, then suspend or restore the account. Press and hold the same top-right icon to exit admin mode and return to the user app.

The long-press entry/exit is a demo shortcut so the admin UI can be shown without adding an extra item to the team's agreed five-tab user navigation. Replace it with the real authenticated admin route during team integration.

## Project structure

```text
Maskani_MyPart/
├── App.js
├── app.json
├── package.json
├── assets/
│   ├── property-1.png ... property-4.png
│   ├── profile-avatar.png
│   └── user-*.png
└── src/
    ├── components/                 # shared UI primitives
    ├── context/                    # application state contract/provider
    ├── data/
    │   ├── mockData.js              # demo data
    │   ├── assetImages.js           # bundled visual assets
    │   └── repositories/
    │       └── AsyncStorageAppRepository.js
    ├── features/
    │   ├── favorites/
    │   ├── profile/
    │   └── moderation/
    ├── navigation/                 # five user tabs + demo admin route
    └── theme/                      # shared MASKANI colors
```

## SOLID and responsibilities

- **Single Responsibility:** each screen handles one page; cards/rows/buttons are separate components; local persistence is isolated in the repository; mock fixtures and design colors have their own modules.
- **Open/Closed:** shared buttons and status/UI components are configured through props and variants rather than copied and edited per screen.
- **Liskov Substitution:** this UI uses composition rather than inheritance, so LSP is not artificially claimed as a major feature of the implementation.
- **Interface Segregation:** feature components receive focused props and callbacks, not the entire application state.
- **Dependency Inversion:** the provider receives a repository dependency from `App.js`; screens use the context contract rather than accessing AsyncStorage directly.

## Team integration notes

- Keep the agreed five user tabs: `Explorer`, `Favoris`, `Messages`, `Visites`, `Profil`. This module implements the `Favoris` and `Profil` destinations; the other destinations are placeholders for teammates' screens.
- When merging, keep **one** app navigator and connect the existing `Favoris` and `Profil` destinations to these screens. Do not create a second bottom navigation.
- Share one favorites source of truth with the Explorer/property-results feature. Its heart action should call the same `toggleFavorite(propertyId)` operation.
- Connect profile updates to the team's authentication/profile API.
- Restrict the admin route using the real authenticated role. The long-press shortcut is only for the standalone demo.
- Connect moderation actions to backend endpoints and enforce authorization on the server. The local demo updates its persisted local state, but it does not suspend a real account or change a production listing.

## Data and limitations

Favorites, profile preferences, report decisions, listing visibility and user statuses are stored locally with AsyncStorage, so they survive an app reload on the same installation. The storage key was versioned for this refined reference-matched demo so that older test data does not override the updated sample data. They are demonstration data, not a live backend. A real application still needs API integration, server-side permissions, and an audit trail for moderation decisions.


## Expo Go compatibility (SDK 58)

This edition uses Expo SDK 58.1 because your installed Expo Go requires SDK 58. SDK 58 uses React Native 0.88 and React 19.3. The package manifest includes `babel-preset-expo` explicitly; without it Metro cannot start. The legacy `expo.splash` field has also been removed to satisfy the SDK 58 app-config schema. If you are reusing an old extracted folder, remove its `node_modules` and `package-lock.json` before reinstalling so npm does not reuse the SDK 54 dependency tree.

PowerShell clean reinstall (run from this project folder):

```powershell
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
npm install
npx expo install --fix
npx expo-doctor
npx expo start --clear
```

Expected configuration: Expo `~58.1.0`, React Native `0.88.1`, React `19.3.0`, and Babel preset `~58.0.27`. Run `npx expo-doctor` and confirm all checks pass before scanning the QR code. If it reports a new mismatch, keep the complete output rather than forcing an `npm audit fix --force`.
