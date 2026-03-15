# Busora Driver App

A modern Flutter app for bus drivers to securely log in, view assigned buses, and update their real-time location to the Busora backend (which syncs with Firebase Realtime Database). Includes online/offline status, robust authentication, and a user-friendly dashboard.

## Features
- Secure login and signup (JWT, userId management)
- View assigned bus details
- Online/offline toggle for driver status
- Real-time location updates (manual and auto)
- Only allows location updates when online and assigned to a bus
- Error/status feedback for all actions
- Modern, responsive UI

## Getting Started

### Prerequisites
- Flutter 3.x
- Dart 3.x
- Android/iOS device or emulator
- Busora backend running and accessible

### Setup
1. Clone the repo:
   ```sh
   git clone <repo-url>
   cd driver_app
   ```
2. Install dependencies:
   ```sh
   flutter pub get
   ```
3. Run the app using `--dart-define` for backend URL selection.

   Local backend (LAN / same Wi-Fi):
   ```sh
   flutter run --dart-define=API_BASE_URL=http://<YOUR_LAPTOP_IP>:8000/api
   ```

   Render backend:
   ```sh
   flutter run --dart-define=API_BASE_URL=https://bustracking-oxby.onrender.com/api
   ```

4. Default run (uses app default API base URL):
   ```sh
   flutter run
   ```

## Project Structure
```
driver_app/
├── lib/
│   ├── main.dart
│   ├── models/
│   ├── screens/
│   ├── services/
│   └── ...
├── android/
├── ios/
├── web/
├── test/
└── README.md
```

## Key Files
- `lib/screens/main_screen.dart` — Dashboard, online/offline toggle, location updates
- `lib/services/api_service.dart` — All backend API calls
- `lib/services/session_service.dart` — Token/userId storage
- `lib/screens/login_screen.dart` — Login UI and logic
- `lib/screens/bus_info_screen.dart` — Assigned bus info

## Security & Best Practices
- Never hardcode secrets or production backend URLs in public repos
- All API calls use JWT and userId for authentication
- Online/offline status is synced with backend
- Location updates are only sent when online

## Backend Integration
- Requires Busora backend (FastAPI) with endpoints:
  - `/auth/login`, `/auth/register`
  - `/buses` (GET)
  - `/bus-locations-realtime/update` (POST)
  - `/drivers/status` (POST)

The API base URL is read from `API_BASE_URL` in `lib/config.dart` using Dart defines.

## Launcher Icon (Android)

The Android launcher icon is generated with `flutter_launcher_icons` using adaptive icon assets.

- Foreground: `assets/icon/favicon.png`
- Foreground: `assets/icon/driver_logo.png`
- Background: `#FFFFFF` (`@color/ic_launcher_background`)
- Manifest references:
   - `android:icon="@mipmap/ic_launcher"`
   - `android:roundIcon="@mipmap/ic_launcher_round"`

### Regenerate Icons

From `driver_app/`:

```sh
..\flutter\bin\flutter.bat pub get
..\flutter\bin\flutter.bat pub run flutter_launcher_icons
```

### Verify On Device/Emulator

1. Uninstall the app from the device/emulator (to clear launcher icon cache).
2. Reinstall and run:

```sh
..\flutter\bin\flutter.bat run
```

3. Check launcher icon on home screen:
    - logo should appear visually larger
    - centered with normal safe padding
    - no tiny logo look inside the rounded square

If the icon still looks too small, replace `assets/icon/driver_logo.png` with a tighter-cropped foreground PNG (less empty margin), then regenerate icons again.

## SIH Compliance
- Accessibility, multilingual, privacy, and open data features included
- Modular, maintainable codebase for easy upgrades

## Contact
For support, contact the Busora admin team at busora.app@gmail.com.
