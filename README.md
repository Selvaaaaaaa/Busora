# Busora — Smart Public Transit & Real-Time Bus Tracking System

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2018-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![Flutter](https://img.shields.io/badge/Mobile-Flutter%203.x-02569B?style=flat&logo=flutter&logoColor=white)](https://flutter.dev/)
[![Firebase](https://img.shields.io/badge/Database-Firebase%20Firestore-FFCA28?style=flat&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Docker](https://img.shields.io/badge/Containerization-Docker-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)

**Busora** is an end-to-end smart public transit solution featuring real-time bus location tracking, route management, automated driver position streaming, and user-facing arrival notifications.

The platform consists of a high-performance **FastAPI backend**, a **React web management dashboard**, a dedicated **Flutter driver mobile application** for continuous GPS streaming, and a multi-platform **Flutter passenger mobile/web application**.

---

## Table of Contents

- [Busora — Smart Public Transit \& Real-Time Bus Tracking System](#busora--smart-public-transit--real-time-bus-tracking-system)
  - [Table of Contents](#table-of-contents)
  - [System Architecture \& Core Modules](#system-architecture--core-modules)
  - [Tech Stack](#tech-stack)
    - [Backend Service (`backend/`)](#backend-service-backend)
    - [Web Admin Dashboard (`frontend/`)](#web-admin-dashboard-frontend)
    - [Driver Mobile App (`driver_app/`)](#driver-mobile-app-driver_app)
    - [User Mobile \& Web App (`user_app/`)](#user-mobile--web-app-user_app)
    - [Infrastructure \& DevOps](#infrastructure--devops)
  - [Prerequisites \& System Requirements](#prerequisites--system-requirements)
  - [Project Directory Structure](#project-directory-structure)
  - [Environment Configuration](#environment-configuration)
    - [1. Backend Environment Variables (`backend/.env`)](#1-backend-environment-variables-backendenv)
    - [2. Frontend Environment Variables (`frontend/.env`)](#2-frontend-environment-variables-frontendenv)
  - [Getting Started \& Local Setup](#getting-started--local-setup)
    - [1. Backend Setup (FastAPI)](#1-backend-setup-fastapi)
    - [2. Frontend Web Dashboard Setup (React)](#2-frontend-web-dashboard-setup-react)
    - [3. Driver Application Setup (Flutter)](#3-driver-application-setup-flutter)
    - [4. User Application Setup (Flutter)](#4-user-application-setup-flutter)
  - [Docker Deployment](#docker-deployment)
  - [API Documentation](#api-documentation)
    - [Primary Endpoints Overview](#primary-endpoints-overview)
  - [CI/CD \& Testing](#cicd--testing)
    - [Running Local Checks](#running-local-checks)
      - [Backend Lint \& Tests](#backend-lint--tests)
      - [Frontend Build Check](#frontend-build-check)
      - [Flutter Static Analysis](#flutter-static-analysis)
  - [Contributing](#contributing)
  - [License](#license)

---

## System Architecture & Core Modules

```
                              ┌──────────────────────────────┐
                              │     Driver Mobile App        │
                              │ (Flutter GPS / WebSockets)   │
                              └──────────────┬───────────────┘
                                             │ GPS Streams
                                             ▼
┌──────────────────────────────┐    ┌──────────────────────────────┐    ┌──────────────────────────────┐
│    Admin Web Dashboard       │◄──►│    FastAPI Backend Service   │◄──►│    User Mobile / Web App     │
│    (React + Vite + Tailwind) │    │  (Authentication / Firestore)│    │   (Flutter + Riverpod + Maps)│
└──────────────────────────────┘    └──────────────┬───────────────┘    └──────────────────────────────┘
                                                   │
                                                   ▼
                                    ┌──────────────────────────────┐
                                    │  Firebase Firestore & Redis  │
                                    └──────────────────────────────┘
```

The repository is structured as a monorepo containing four main sub-projects:

1. **`backend`**: Core REST API and WebSocket engine handling authentication, bus/route management, geospatial coordinate ingestion, and real-time broadcasting.
2. **`frontend`**: Administrative dashboard for transport operators to manage fleets, monitor live bus positions, update routes, and inspect analytics.
3. **`driver_app`**: Cross-platform mobile app used by bus drivers to log in, select assigned buses, toggle operational state, and stream live GPS metrics to the backend.
4. **`user_app`**: Passenger app providing live interactive maps, route search, ETA estimates, and transit schedules.

---

## Tech Stack

### Backend Service (`backend/`)
- **Framework**: Python 3.10+ & FastAPI
- **ASGI Server**: Uvicorn / Wsproto
- **Database**: Firebase Admin SDK & Google Cloud Firestore
- **Authentication**: JWT (`python-jose`, `passlib`, `bcrypt`) & Twilio OTP integration
- **Caching & Rate-Limiting**: Redis & SlowAPI
- **Real-Time Delivery**: WebSockets & `brotli-asgi` compression

### Web Admin Dashboard (`frontend/`)
- **Framework**: React 18+ with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS & PostCSS
- **State & HTTP**: Axios & React Context
- **Deployment**: Nginx in Docker / Vercel

### Driver Mobile App (`driver_app/`)
- **Framework**: Flutter 3.19+ & Dart
- **Location Services**: `geolocator`, `flutter_background_service`
- **Network**: WebSockets (`web_socket_channel`) & REST HTTP client
- **Storage**: `shared_preferences`
- **Notifications**: `flutter_local_notifications`

### User Mobile & Web App (`user_app/`)
- **Framework**: Flutter 3.19+ & Dart
- **State Management**: Riverpod
- **HTTP & Sockets**: Dio & `web_socket_channel`
- **Mapping & UI**: `flutter_map` (OpenStreetMap integration)

### Infrastructure & DevOps
- **Containerization**: Docker & Docker Compose
- **Web Server**: Nginx (reverse proxy for static frontend)
- **CI/CD**: GitHub Actions (`.github/workflows/ci.yml`)

---

## Prerequisites & System Requirements

Before setting up Busora locally, ensure your machine satisfies the following software dependencies:

| Tool / Runtime | Minimum Version | Recommended Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Python** | `3.10.0` | `3.11.x` | Running backend FastAPI server |
| **Node.js** | `18.0.0` | `20.x.x` (LTS) | Compiling React frontend dashboard |
| **npm** | `9.0.0` | `10.x.x` | Package management for frontend |
| **Flutter SDK** | `3.19.0` | `3.22.x` | Building Driver and User Flutter apps |
| **Dart SDK** | `3.3.0` | Included with Flutter | Executing Dart mobile runtime |
| **Docker Engine** | `20.10.0` | Latest | Containerized execution (optional) |
| **Docker Compose** | `v2.0.0` | Latest | Multi-container orchestration (optional) |
| **Firebase Account** | Service Account Key | Firestore enabled | Cloud database & authentication |

---

## Project Directory Structure

```text
Busora/
├── .github/                      # CI/CD Workflows
│   └── workflows/
│       └── ci.yml                # Automated build, test, and release pipeline
├── backend/                      # Python FastAPI REST & WebSocket Server
│   ├── app/
│   │   ├── ai/                   # Route optimization & AI services
│   │   ├── email_templates/      # Transactional HTML email templates
│   │   ├── models/               # Pydantic data schemas
│   │   ├── routes/               # API route controllers (auth, buses, routes, tracking)
│   │   ├── services/             # Firebase & business logic adapters
│   │   ├── utils/                # Security, JWT, and helper utilities
│   │   ├── email_utils.py        # Mail delivery utility
│   │   ├── firebase.py           # Firebase Admin SDK initialization
│   │   ├── main.py               # Application entrypoint & middleware setup
│   │   ├── middleware.py         # CORS & request safety middleware
│   │   └── rate_limit.py         # Rate limiting engine
│   ├── .env.example              # Template environment variables
│   ├── Dockerfile                # Backend container definition
│   ├── requirements.txt          # Python package requirements
│   └── serviceAccountKey.json    # Firebase service credentials (GITIGNORED)
├── driver_app/                   # Driver Flutter App (Android / iOS)
│   ├── android/                  # Android native project files
│   ├── ios/                      # iOS native project files
│   ├── lib/
│   │   ├── config.dart           # App environment configuration
│   │   ├── models/               # Bus & driver state models
│   │   ├── screens/              # UI screens (Login, Tracking, Settings)
│   │   ├── services/             # GPS background worker & WebSocket client
│   │   └── theme/                # UI design system & branding
│   └── pubspec.yaml              # Flutter dependencies manifest
├── frontend/                     # React + Vite Web Admin Dashboard
│   ├── public/                   # Static web assets
│   ├── src/
│   │   ├── components/           # Reusable UI controls and widgets
│   │   ├── contexts/             # Global Auth & Fleet state contexts
│   │   ├── lib/                  # API client & utility functions
│   │   ├── types/                # TypeScript interfaces
│   │   └── config.ts             # Dashboard environment settings
│   ├── Dockerfile                # Nginx multi-stage build container
│   ├── nginx.conf                # Nginx proxy configuration
│   ├── package.json              # Node.js dependencies
│   ├── tailwind.config.js        # Design tokens & tailwind rules
│   └── vite.config.ts            # Vite bundler options
├── user_app/                     # Passenger Flutter App (Android / iOS / Web)
│   ├── lib/
│   │   ├── config/               # App settings & endpoint bindings
│   │   ├── models/               # Route & bus position models
│   │   ├── networking/           # Dio HTTP client & WebSocket listener
│   │   ├── repositories/         # Data access layer
│   │   ├── state/                # Riverpod providers
│   │   └── ui/                   # Responsive UI views & interactive maps
│   └── pubspec.yaml              # Flutter dependencies manifest
├── docker-compose.yml            # Local multi-service orchestrator
├── package.json                  # Workspace metadata
└── README.md                     # Main project documentation
```

---

## Environment Configuration

### 1. Backend Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure the values:

```env
ENV=development

# Firebase Service Account
FIREBASE_KEY=serviceAccountKey.json

# Security & Tokens
JWT_SECRET=your-super-secret-jwt-key
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# Traffic Control & Security
RATE_LIMIT=100/min
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
CSRF_ENABLED=true

# Optional Integration Keys
REDIS_URL=redis://localhost:6379
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
```

> **Important**: Place your Firebase Service Account credentials JSON file at `backend/serviceAccountKey.json`. Do not commit this file to source control.

### 2. Frontend Environment Variables (`frontend/.env`)

Create `frontend/.env` (based on `frontend/.env.example`):

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_WS_BASE_URL=ws://127.0.0.1:8000
```

---

## Getting Started & Local Setup

Clone the repository before proceeding:

```bash
git clone https://github.com/Selvaaaaaaa/Busora.git
cd Busora
```

### 1. Backend Setup (FastAPI)

```bash
# Navigate to backend directory
cd backend

# Create and activate a Python virtual environment
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
# macOS/Linux
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Ensure serviceAccountKey.json is placed inside backend/ directory
# this is running comment for backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API server will run at `http://127.0.0.1:8000`.

---

### 2. Frontend Web Dashboard Setup (React)

```bash
# Navigate to frontend directory
cd frontend

# Install Node modules
npm install

# Start Vite development server
npm run dev
```

The web dashboard will be available at `http://localhost:5173`.

---

### 3. Driver Application Setup (Flutter)

```bash
# Navigate to driver_app directory
cd driver_app

# Fetch Flutter dependencies
flutter pub get

# Run on connected device or emulator with backend API URL
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

*Note: For testing on a physical mobile device, replace `127.0.0.1` with your computer's local Wi-Fi IP address (e.g., `http://192.168.1.50:8000/api`).*

---

### 4. User Application Setup (Flutter)

```bash
# Navigate to user_app directory
cd user_app

# Fetch Flutter dependencies
flutter pub get

# Run on Chrome / Web
flutter run -d chrome --dart-define=API_BASE_URL=http://127.0.0.1:8000/api

# Run on Android / iOS
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8000/api
```

---

## Docker Deployment

You can run both the Backend service and Web Frontend simultaneously using Docker Compose.

1. Ensure `backend/.env` and `backend/serviceAccountKey.json` are present.
2. Run Docker Compose:

```bash
# Start all services in detached mode
docker-compose up --build -d
```

| Service | Host URL | Container Port |
| :--- | :--- | :--- |
| **Backend API** | `http://localhost:8000` | `8000` |
| **Frontend Dashboard** | `http://localhost:5173` | `80` (Nginx) |

To stop the services:

```bash
docker-compose down
```

---

## API Documentation

When the backend server is running, Interactive API documentation is generated automatically by OpenAPI:

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

### Primary Endpoints Overview

- `POST /api/auth/register` — Driver/User Registration
- `POST /api/auth/login` — Authentication & JWT Token Issuance
- `GET /api/buses` — List active buses and details
- `POST /api/bus-locations-realtime/update` — Driver position telemetry ingest
- `GET /api/routes` — Transit routes and stop coordinates
- `WS /api/ws/tracking/{bus_id}` — Real-time WebSocket location broadcast stream

---

## CI/CD & Testing

Automated build, linting, and packaging workflows are configured via GitHub Actions in `.github/workflows/ci.yml`.

### Running Local Checks

#### Backend Lint & Tests
```bash
cd backend
python -m pytest
```

#### Frontend Build Check
```bash
cd frontend
npm run build
```

#### Flutter Static Analysis
```bash
cd driver_app
flutter analyze

cd ../user_app
flutter analyze
```

---

## Contributing

1. Fork the repository and create your feature branch: `git checkout -b feature/amazing-feature`.
2. Commit your changes: `git commit -m 'Add amazing feature'`.
3. Verify local builds and linters pass for modified subprojects.
4. Push to the branch: `git push origin feature/amazing-feature`.
5. Open a Pull Request detailing your changes.

---

## License

This project is licensed under the **ISC License**. See the [LICENSE](LICENSE) file for full details.

