# MASKANI design reference mapping

The original team mockup sheets are the visual source of truth. The implementation must not introduce a separate visual system.

| Feature | Reference target | Required on-screen content | Main visual constraints |
|---|---|---|---|
| Favorites | Screen 10 | `Mes favoris (4)`, `Vos annonces enregistrées`, four saved properties | Horizontal photo cards, red filled hearts, green DH/month prices, bed/surface/floor metadata, five-item bottom bar with Favoris active |
| Profile overview | Screen 15 | Ilyass, email, owner mode, four menu destinations and logout | Centered circular portrait with camera action, upper-right gear, pale-green edit action and owner-mode card, white rounded menu and logout cards, five-item bottom bar with Profil active |
| Profile settings | Screen 16 | Personal name/e-mail/phone, French language, notifications, save action | Back arrow, centered title, three outlined information rows, Preferences heading, language/notification rows and full-width green save button; no bottom bar |
| Admin reports | Screen 23 | Admin header, Annonces (12), Signalements (5), three visible report cards and selected report detail | MASKANI wordmark, pale red Admin badge, person icon, green active tab underline, bordered report cards, thumbnail + Examiner button + date, report detail card and red outline/solid actions; no user bottom bar |
| Admin users | Screen 24 | Four users, search, selected Karim Haddad detail, reason and two actions | Same admin header, `Utilisateurs` title, light-grey search field, compact avatar rows with status pills and chevrons, bordered detail panel, reason counter and green/red actions; no user bottom bar |

## Shared visual tokens

- Navy: `#10243D`
- MASKANI green: `#079B70`
- Pale green: `#E8F6F1`
- Danger red: `#E52E36`
- White: `#FFFFFF`
- Borders: cool light greys around `#E9EEF1`

## Reference content notes

- Favorites use the four property titles, neighborhoods, prices, room counts, surfaces, floors and photos in `src/data/mockData.js`.
- The profile overview displays the first name `Ilyass`, while the settings screen displays the full name `Ilyass Benali`.
- Report cards use the reference titles `Appartement moderne et lumineux`, `Studio centre-ville` and `Appartement familial` with their matching reasons and April 2025 dates.
- The first report detail identifies `Imane B. (utilisateur vérifié)` and displays `10 avr. 2025 à 14h32`.
- The users page opens with `Karim Haddad` selected and the suspension reason populated, as in screen 24.

The team reference sheets are composite mockups rather than device screenshots. Final pixel-level validation must compare screenshots captured from Expo Go at the same logical viewport and device scale. System status-bar/notch rendering can vary by device and operating system.
