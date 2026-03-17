# Busora Flutter App

Flutter rebuild of the Busora React frontend for Android, iOS, and Flutter Web. The FastAPI backend under `../backend` stays unchanged and is consumed through the same `/api/*` contract already used by the TypeScript frontend.

## Stack

- Riverpod for app state and controllers
- Dio with interceptors for auth and metrics
- `web_socket_channel` for live bus updates
- `google_maps_flutter` on mobile and optional web support via `google_maps_flutter_web`
- `shared_preferences` plus `flutter_secure_storage` for persisted session data
- `go_router` for navigation
- `flutter_localizations` and `intl` for localization scaffolding

## Project layout

```text
lib/
	config/
	models/
	networking/
	repositories/
	routing/
	state/
	ui/
	l10n/
```

## Development

From the repo root:

```powershell
cd user_app
..\flutter\bin\flutter.bat pub get
..\flutter\bin\flutter.bat run -d chrome --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

For Android or iOS:

```powershell
cd user_app
..\flutter\bin\flutter.bat run --dart-define=API_BASE_URL=http://10.0.2.2:8000/api
```

Optional runtime flags:

```text
--dart-define=WS_BASE_URL=ws://127.0.0.1:8000
--dart-define=TRACKING_DEBUG=true
--dart-define=BUS_ACTIVE_THRESHOLD_MS=60000
--dart-define=ENABLE_WEB_GOOGLE_MAPS=true
```

## Google Maps setup (mobile)

Set a Google Maps API key for Android and iOS.

- Android:
	- Build uses `MAPS_API_KEY` from Gradle property or environment variable.
	- Example (PowerShell): `$env:MAPS_API_KEY="your_key"`
- iOS:
	- Set `MAPS_API_KEY` in `ios/Flutter/Debug.xcconfig` and `ios/Flutter/Release.xcconfig`.

Without a valid key, native map tiles may fail to render.

## Notes

- WebSocket tracking is used for the selected bus. If the socket drops, the app falls back to REST with adaptive backoff instead of fixed polling.
- Active/inactive bus status is derived from live location freshness using `BUS_ACTIVE_THRESHOLD_MS`.
- GET-heavy endpoints use in-flight dedupe and TTL caching in the shared request coordinator.
- Metrics counters and timings are emitted through the debug logger when `TRACKING_DEBUG=true`.
- If web Google Maps is not enabled, the tracking screen uses a non-breaking fallback preview so `flutter run -d chrome` still works.

## GitHub Actions CI/CD (User App)

The repository workflow at [.github/workflows/ci.yml](../.github/workflows/ci.yml) now includes:

- User app Flutter CI job (analyze + release APK + release web build)
- User app GitHub Release job on push to `main` when user app files change
- Manual run support via `workflow_dispatch` (`force_user_build`)

### Required repository secrets

Set these in GitHub: Repository Settings -> Secrets and variables -> Actions.

- `USER_APP_API_BASE_URL`:
	- Render backend API base URL including `/api`
	- Example: `https://your-render-service.onrender.com/api`
- `USER_APP_WS_BASE_URL` (optional but recommended):
	- WebSocket base URL (no `/api`)
	- Example: `wss://your-render-service.onrender.com`

### Release artifacts

Each user app release uploads:

- Android APK: `app-release.apk`
- Flutter web bundle: `user-app-web.zip`

### Folder name compatibility

The workflow auto-detects either app folder name:

- `user_app`
- `flutter_app`

This allows CI/CD to continue working while you finish local folder renaming.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Learn Flutter](https://docs.flutter.dev/get-started/learn-flutter)
- [Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Flutter learning resources](https://docs.flutter.dev/reference/learning-resources)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
