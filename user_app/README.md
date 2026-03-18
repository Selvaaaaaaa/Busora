# Busora User App

Flutter user application for Busora (Android, iOS, and web targets).

## Current Stage

Implemented now:
- Base app shell and routing
- Backend API integration structure
- Live tracking support through WebSocket + REST fallback
- Shared configuration and state layers

In progress:
- Feature parity with existing web frontend
- UI and UX stabilization
- Incremental module rollout

## Stack

- Flutter
- Dart
- Riverpod
- Dio
- web_socket_channel
- flutter_map

## Project Layout

```text
user_app/
  lib/
    config/
    models/
    networking/
    repositories/
    routing/
    state/
    ui/
    l10n/
  pubspec.yaml
  README.md
```

## Run Locally (Windows)

From repository root:

```powershell
cd user_app
..\flutter\bin\flutter.bat pub get
..\flutter\bin\flutter.bat run -d chrome --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

Optional flags:

```text
--dart-define=WS_BASE_URL=ws://127.0.0.1:8000
--dart-define=TRACKING_DEBUG=true
```

## CI/CD Notes

User app build/release flow is defined in:
- ../.github/workflows/ci.yml

Current workflow uses API_BASE_URL secret for user app API configuration.

## Notes

- Keep environment values outside source control.
- Treat this app as active migration work, not final feature-complete release.
