# Busora Driver App

Flutter app for Busora drivers.

## Current Stage

Implemented now:
- Driver login flow
- Assigned bus visibility
- Online/offline status toggle
- Location update flow to backend
- Basic session persistence

In progress:
- UX polish
- Additional edge-case handling
- Broader test coverage

## Stack

- Flutter
- Dart
- Geolocator
- WebSocket channel
- Shared preferences

## Run Locally

```bash
git clone https://github.com/Selvaaaaaaa/Busora.git
cd Busora/driver_app
flutter pub get --enforce-lockfile
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

For device testing on a local network, replace `127.0.0.1` with your host LAN IP instead.

## Deployment & Release Builds

### Prerequisites
- Flutter SDK (3.41.4 recommended)
- Android Studio or VS Code
- Accessible FastAPI backend service

### Building for Release
- Configure the API endpoint via `--dart-define=API_BASE_URL=https://<your-backend-host>/api` rather than hardcoding URLs in service files.
- **Android APK (unsigned/debug local verification only):**
  ```bash
  flutter build apk --release --dart-define=API_BASE_URL=https://<your-backend-host>/api
  ```
- **Production Android Signing:** Configure `BUSORA_ANDROID_KEYSTORE`, `BUSORA_ANDROID_STORE_PASSWORD`, `BUSORA_ANDROID_KEY_ALIAS`, and `BUSORA_ANDROID_KEY_PASSWORD` (see root `BUSORA_RELEASE_READINESS.md` for the signed release runbook and Google Play Store guidelines).
- **iOS:** Follow Apple distribution signing guidelines and verify `ios/Runner/Info.plist` network and background location permissions.

### Support
Contact `busora.app@gmail.com` for deployment or technical issues.

## Key Backend Endpoints Used

- /auth/login
- /auth/register
- /buses
- /bus-locations-realtime/update
- /drivers/status

## Notes

- Do not hardcode production URLs or secrets.
- Keep API base URL configurable with dart-define.
