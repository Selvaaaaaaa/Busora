# Busora

Busora is a smart public transit project with real-time bus tracking.

This repository currently contains:
- Backend API (FastAPI + Firebase)
- Web frontend dashboard (React + Vite)
- Driver mobile app (Flutter)
- User mobile/web Flutter app (in active migration from web frontend)

## Current Stage

The project is in active development.

Implemented and usable now:
- Authentication flow (OTP/JWT-based endpoints)
- Bus and route APIs
- Real-time bus location update flow from driver app to backend
- Web dashboard with core tracking and management screens
- CI workflow for build/analyze and release artifacts

In progress:
- User app Flutter migration and feature parity improvements
- Production hardening and cleanup across modules
- Documentation alignment across subprojects

## Repository Structure

- backend: FastAPI server, routes, services, Firebase integration
- frontend: React + TypeScript web dashboard
- driver_app: Flutter app for drivers
- user_app: Flutter app for users
- .github/workflows: CI/CD workflows
- docker-compose.yml: local container orchestration

## Tech Stack (Current)

Backend:
- Python
- FastAPI
- Uvicorn
- Firebase Admin SDK
- Redis (where configured)

Frontend:
- React
- TypeScript
- Vite
- Tailwind CSS

Mobile:
- Flutter
- Dart

## Quick Start

1. Clone repository

```bash
git clone https://github.com/Selvaaaaaaa/Busora.git
cd Busora
```

2. Start backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

3. Start frontend

```bash
cd ../frontend
npm install
npm run dev
```

4. Run driver app

```bash
cd ../driver_app
flutter pub get
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

5. Run user app (optional)

```bash
cd ../user_app
..\flutter\bin\flutter.bat pub get
..\flutter\bin\flutter.bat run -d chrome --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

## Environment Notes

Backend needs Firebase configuration and JWT/secret settings.
Use backend/.env.example as a baseline.

Frontend uses:
- VITE_API_BASE_URL
- VITE_WS_BASE_URL (if needed)

Driver app and user app use Dart define values for API base URL.

## CI/CD

Main workflow:
- .github/workflows/ci.yml

The workflow handles build/analyze and app artifact flows based on changed paths and manual triggers.

## Documentation

For module-specific details, see:
- backend/README.md
- frontend/README.md
- driver_app/README.md
- user_app/README.md

## Contribution

1. Create a feature branch
2. Make focused changes
3. Run local checks for affected module
4. Open a pull request

## License

See LICENSE in the repository root.
