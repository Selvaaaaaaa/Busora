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
cd driver_app
flutter pub get
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

For device testing on local network, use your host IP instead of 127.0.0.1.

## Key Backend Endpoints Used

- /auth/login
- /auth/register
- /buses
- /bus-locations-realtime/update
- /drivers/status

## Notes

- Do not hardcode production URLs or secrets.
- Keep API base URL configurable with dart-define.
