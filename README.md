<p align="center">
  <h1 align="center">🚍 Busora</h1>
  <p align="center">
    <strong>Smart Public Transit — Real-Time Bus Tracking, ETA Predictions & Fleet Management</strong>
  </p>
  <p align="center">
    <a href="https://github.com/Selvaaaaaaa/Busora/actions"><img src="https://img.shields.io/github/actions/workflow/status/Selvaaaaaaa/Busora/ci.yml?branch=main&style=flat-square&logo=github&label=build" alt="Build Status"></a>
    <a href="https://github.com/Selvaaaaaaa/Busora/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Selvaaaaaaa/Busora?style=flat-square&color=blue" alt="License"></a>
    <a href="https://github.com/Selvaaaaaaa/Busora/releases"><img src="https://img.shields.io/github/v/release/Selvaaaaaaa/Busora?style=flat-square&color=green" alt="Version"></a>
    <a href="https://github.com/Selvaaaaaaa/Busora/stargazers"><img src="https://img.shields.io/github/stars/Selvaaaaaaa/Busora?style=flat-square" alt="Stars"></a>
    <a href="https://github.com/Selvaaaaaaa/Busora"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square" alt="PRs Welcome"></a>
  </p>
</p>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Deployment Guide](#-deployment-guide)
- [API Documentation](#-api-documentation)
- [Project Structure](#-project-structure)
- [Contributing](#-contributing)
- [Testing](#-testing)
- [Roadmap](#-roadmap)
- [License & Author](#-license--author)

---

## 🔭 Overview

**Busora** is a full-stack, real-time public transit platform that combines live GPS bus tracking, intelligent ETA predictions, a driver companion app, and an admin fleet-management dashboard into one cohesive system.

It was built to solve the daily frustration of commuters who never know *when* their bus will actually arrive — and to give transit operators actionable visibility into their fleet.

### Who is it for?

| Persona | Value |
|---------|-------|
| 🧑‍💼 **Commuters** | Live map, accurate ETAs, push notifications, SOS alerts |
| 🚌 **Bus Drivers** | Lightweight mobile app for status & location broadcasting |
| 🛡️ **Transit Admins** | Dashboard for routes, buses, users, analytics, incident reports |
| 🧑‍💻 **Developers** | Open data API, WebSocket feeds, clean REST endpoints |

### Demo

> **📸 Screenshot / Demo placeholder**
>
> _Replace with a GIF or screenshot of the live map view._
>
> ```
> [ Live Map Preview ]
> ```

---

## ✨ Features

- **Live Bus Tracking** — Real-time GPS positions streamed via WebSocket and plotted on an interactive Leaflet/OpenStreetMap map.
- **ETA Predictions** — Haversine-based calculations with speed data; ready for ML-enhanced predictions via TensorFlow / Scikit-Learn.
- **Driver Companion App** — Flutter mobile app for drivers to go online, broadcast location, and manage status.
- **Admin Dashboard** — Full-featured React dashboard: manage buses, routes, users, feedback, lost & found, SOS/incident reports, timetables, and analytics.
- **User Dashboard** — Gamified experience with points, levels, achievements, and reward tracking.
- **Authentication & Security** — JWT access/refresh tokens, OTP (email), 2FA toggle, rate limiting, HTTPS redirect, CORS whitelisting.
- **Push & Email Notifications** — Template-based HTML emails (OTP, welcome, SOS alerts, incident reports) and in-app notification system.
- **SOS & Incident Reporting** — One-tap emergency button with admin alerting via push + email; incident reports with photo upload.
- **Lost & Found** — Community-driven lost item reporting with point rewards.
- **Batch Upload** — CSV/bulk import for buses, routes, users, and lost & found data.
- **Open Data API** — Public, unauthenticated endpoint for live bus locations.
- **SMS Integration** — Twilio webhook returns bus ETA/location via SMS (TwiML).
- **PWA Support** — Installable Progressive Web App with offline caching (Workbox).
- **i18n** — Internationalization support via `i18next`.
- **3D Visuals** — Three.js / React Three Fiber elements on the landing page.

---

## 🛠️ Tech Stack

### Frontend (Web Dashboard)

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.3 | UI framework |
| TypeScript | 5.5 | Type safety |
| Vite | 7.1 | Build tool & dev server |
| Tailwind CSS | 3.4 | Utility-first styling |
| React Router | 7.12 | Client-side routing |
| Leaflet + React Leaflet | 1.9 / 4.2 | Interactive maps |
| Zustand | 5.0 | State management |
| React Query (TanStack) | 5.87 | Server state & caching |
| Framer Motion | 12.23 | Animations |
| Three.js + R3F | 0.180 | 3D visuals |
| Firebase JS SDK | 12.2 | Auth & Firestore client |
| i18next | 25.5 | Internationalization |
| Zod | 4.1 | Schema validation |
| Vite PWA | 1.0 | Service worker & offline |

### Backend (API Server)

| Technology | Version | Purpose |
|------------|---------|---------|
| Python | 3.13 | Runtime |
| FastAPI | latest | Async REST framework |
| Uvicorn | latest | ASGI server |
| Firebase Admin SDK | latest | Firestore, Realtime DB, Storage |
| Redis | — | Token blacklist & caching |
| PyJWT / python-jose | latest | JWT token handling |
| Jinja2 | latest | Email HTML templates |
| Twilio | latest | SMS webhook (TwiML) |
| SlowAPI | latest | Rate limiting |
| Brotli / Gzip | latest | Response compression |

### Driver App (Mobile)

| Technology | Version | Purpose |
|------------|---------|---------|
| Flutter | 2.17–3.x | Cross-platform mobile |
| Dart | ≥2.17 | Language |
| Geolocator | 14.0 | GPS location |
| Provider | 6.0 | State management |
| WebSocket Channel | 3.0 | Real-time location push |
| Shared Preferences | 2.0 | Local session storage |

### Infrastructure

| Technology | Purpose |
|------------|---------|
| Docker + Docker Compose | Containerization |
| NGINX | Reverse proxy / static serving |
| Vercel | Frontend deployment (optional) |
| Firebase | Database (Firestore + Realtime DB), Storage, Auth |

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

| Tool | Minimum Version | Installation |
|------|----------------|-------------|
| **Git** | 2.x | [git-scm.com](https://git-scm.com/) |
| **Node.js** | 18.x (22.x recommended) | [nodejs.org](https://nodejs.org/) |
| **npm** | 9.x | Bundled with Node.js |
| **Python** | 3.11+ (3.13 recommended) | [python.org](https://www.python.org/) |
| **pip** | latest | Bundled with Python |
| **Docker** _(optional)_ | 24.x+ | [docker.com](https://www.docker.com/) |
| **Docker Compose** _(optional)_ | 2.x+ | Bundled with Docker Desktop |
| **Flutter** _(for driver app)_ | 3.x | [flutter.dev](https://flutter.dev/) |
| **Redis** | 7.x | [redis.io](https://redis.io/) |

You will also need:

- A **Firebase project** with Firestore, Realtime Database, and Storage enabled.
- A Firebase **service account JSON key**.
- _(Optional)_ A **Twilio** account for SMS integration.
- _(Optional)_ An SMTP server (e.g., Gmail App Password) for email features.

---

## 🚀 Installation

### 1. Clone the repository

```bash
git clone https://github.com/Selvaaaaaaa/Busora.git
cd Busora
```

### 2. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Create the environment file:

```bash
cp .env.example .env
# Edit .env with your actual values (see Configuration section)
```

Start the backend server:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at `http://localhost:8000`. API docs at `http://localhost:8000/docs` (Swagger UI).

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install
```

Create the environment file:

```bash
# Create .env in frontend/
echo "VITE_API_BASE_URL=http://localhost:8000/api" > .env
```

Start the development server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`.

### 4. Driver App Setup (Flutter)

```bash
cd ../driver_app

# Get Flutter dependencies
flutter pub get

# Run on a connected device or emulator
flutter run
```

To point at a custom backend:

```bash
flutter run --dart-define=API_BASE_URL=http://YOUR_IP:8000/api
```

## Local + Render Environment Setup

### Frontend (Vite)

Create mode-specific env files in `frontend/`:

```env
# frontend/.env.local
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_WS_BASE_URL=ws://127.0.0.1:8000
```

```env
# frontend/.env.production
VITE_API_BASE_URL=https://bustracking-oxby.onrender.com/api
VITE_WS_BASE_URL=wss://bustracking-oxby.onrender.com
```

Run commands:

```bash
# Start local portal
cd frontend
npm run dev

# Build production portal (uses .env.production)
npm run build
```

After changing any `.env*` file, restart the Vite dev server.

### Driver App (Flutter)

Use Dart define to switch API backend:

```bash
# Local backend on your laptop (phone + laptop must be on same network)
flutter run --dart-define=API_BASE_URL=http://<YOUR_LAPTOP_IP>:8000/api

# Render backend
flutter run --dart-define=API_BASE_URL=https://bustracking-oxby.onrender.com/api
```

### Backend (FastAPI)

Run locally:

```bash
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

CORS must allow local Vite origins (already supported by default):

- `http://localhost:5173`
- `http://127.0.0.1:5173`

### Local Testing (Portal + Backend + Driver)

1. Start backend on port 8000.
2. Start frontend with `npm run dev`.
3. Run driver app with `--dart-define=API_BASE_URL=http://<YOUR_LAPTOP_IP>:8000/api`.
4. Open portal tracking page and verify movement.

### Production (Render)

1. Use frontend production env values pointing to Render.
2. Build frontend with `npm run build`.
3. Run driver app with `--dart-define=API_BASE_URL=https://bustracking-oxby.onrender.com/api`.
4. Verify tracking against Render API and WebSocket base.

### 5. Docker Compose (All-in-One)

From the project root:

```bash
# Build and start all services
docker compose up --build
```

| Service | URL |
|---------|-----|
| Backend API | `http://localhost:8000` |
| Frontend | `http://localhost:5173` |

To stop:

```bash
docker compose down
```

---

## ⚙️ Configuration

### Backend Environment Variables (`backend/.env`)

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `ENV` | `string` | `development` | Environment mode: `development` or `production` |
| `FIREBASE_KEY` | `string` | — | **Required.** Full Firebase service account JSON (single line) |
| `FIREBASE_DATABASE_URL` | `string` | — | **Required.** Firebase Realtime Database URL |
| `FIREBASE_STORAGE_BUCKET` | `string` | `your-bucket.appspot.com` | Firebase Storage bucket name |
| `SECRET_KEY` | `string` | — | **Required.** JWT signing secret (or use `JWT_SECRET`) |
| `JWT_SECRET` | `string` | — | Alias for `SECRET_KEY` |
| `ALGORITHM` | `string` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `int` | `15` | Access token lifetime in minutes |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `int` | `7` | Refresh token lifetime in days |
| `REDIS_URL` | `string` | `redis://localhost:6379/0` | Redis connection URL (token blacklist) |
| `ALLOWED_ORIGINS` | `string` | `""` | Comma-separated CORS origins (e.g., `https://app.busora.com`) |
| `EMAIL_HOST` | `string` | `""` | SMTP server hostname (e.g., `smtp.gmail.com`) |
| `EMAIL_PORT` | `int` | `0` | SMTP port (`465` for SSL, `587` for TLS) |
| `EMAIL_SENDER` | `string` | `""` | Sender email address |
| `EMAIL_PASSWORD` | `string` | `""` | SMTP password / app password |

### Frontend Environment Variables (`frontend/.env`)

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `VITE_API_BASE_URL` | `string` | — | **Required.** Backend API base URL (e.g., `http://localhost:8000/api`) |

### Driver App Build Arguments

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `API_BASE_URL` | `string` | `http://127.0.0.1:8000/api` | Backend API URL (passed via `--dart-define`) |

### Example `.env` file (`backend/.env.example`)

```env
# ── Environment ──
ENV=development

# ── Firebase ──
FIREBASE_KEY={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}
FIREBASE_DATABASE_URL=https://your-project.firebaseio.com
FIREBASE_STORAGE_BUCKET=your-project.appspot.com

# ── JWT ──
SECRET_KEY=your-super-secret-key-change-me
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# ── Redis ──
REDIS_URL=redis://localhost:6379/0

# ── CORS ──
ALLOWED_ORIGINS=http://localhost:5173,https://your-domain.com

# ── Email (SMTP) ──
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=465
EMAIL_SENDER=you@gmail.com
EMAIL_PASSWORD=your-app-password
```

---

## 🌍 Deployment Guide

### Option A: Docker Compose (VPS / Cloud VM)

#### 1. Provision a Server

Any Linux VM (Ubuntu 22.04+ recommended) with Docker & Docker Compose installed.

```bash
# SSH into your server
ssh user@your-server-ip

# Install Docker (if not installed)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
```

#### 2. Clone & Configure

```bash
git clone https://github.com/Selvaaaaaaa/Busora.git
cd Busora

# Create backend env file
cp backend/.env.example backend/.env
nano backend/.env  # Fill in production values
```

Set `ENV=production` and `ALLOWED_ORIGINS=https://your-domain.com`.

#### 3. Production Build & Start

```bash
# Build and run in detached mode
docker compose up --build -d
```

#### 4. NGINX Reverse Proxy (with SSL)

Install NGINX and Certbot on the host:

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
```

Create the site config:

```nginx
# /etc/nginx/sites-available/busora
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # Frontend
    location / {
        proxy_pass http://127.0.0.1:5173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API
    location /api/ {
        proxy_pass http://127.0.0.1:8000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket
    location /ws/ {
        proxy_pass http://127.0.0.1:8000/ws/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

Enable and get SSL:

```bash
sudo ln -s /etc/nginx/sites-available/busora /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Obtain SSL certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

#### 5. Health Check Verification

```bash
# Check backend health
curl -s https://your-domain.com/api/health | jq .

# Expected response:
# { "status": "ok" }

# Check frontend
curl -s -o /dev/null -w "%{http_code}" https://your-domain.com
# Expected: 200
```

---

### Option B: Vercel (Frontend) + Cloud Run / Railway (Backend)

#### Frontend → Vercel

```bash
cd frontend

# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Set environment variable in the Vercel dashboard:

- `VITE_API_BASE_URL` = `https://your-backend-url.com/api`

The included `vercel.json` handles SPA rewrites automatically.

#### Backend → Any Docker Host

```bash
cd backend
docker build -t busora-backend .
docker run -d --env-file .env -p 8000:8000 busora-backend
```

---

## 📡 API Documentation

Base URL: `/api`

> **Interactive Docs:** Run the backend and visit [`/docs`](http://localhost:8000/docs) (Swagger UI) or [`/redoc`](http://localhost:8000/redoc) (ReDoc).

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Register a new user (after OTP verification) |
| `POST` | `/api/auth/login` | Login with email & password → JWT tokens |
| `POST` | `/api/auth/refresh-token` | Refresh access token via httpOnly cookie |
| `POST` | `/api/auth/logout` | Blacklist the refresh token |
| `POST` | `/api/auth/send-otp` | Send OTP to email (register / forgot / 2FA) |
| `POST` | `/api/auth/resend-otp` | Resend OTP |
| `POST` | `/api/auth/verify-otp` | Verify OTP code |

<details>
<summary><strong>Example: Login</strong></summary>

**Request:**

```json
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response (200):**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "user": {
    "uid": "abc123",
    "email": "user@example.com",
    "role": "user",
    "name": "John Doe"
  }
}
```

</details>

### Buses

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/buses` | List all buses |
| `GET` | `/api/buses/{bus_id}` | Get a single bus |
| `POST` | `/api/buses` | Create a bus |
| `PATCH` | `/api/buses/{bus_id}` | Update bus fields |
| `DELETE` | `/api/buses/{bus_id}` | Delete a bus |
| `POST` | `/api/buses/{bus_id}/assign-driver` | Assign driver to bus |
| `POST` | `/api/buses/{bus_id}/assign-routes` | Assign routes to bus |
| `POST` | `/api/buses/{bus_id}/change-status` | Change bus status |

### Routes

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/routes` | List all routes |
| `POST` | `/api/routes` | Create a route (with geocoding) |
| `PATCH` | `/api/routes/{route_id}` | Update a route |
| `DELETE` | `/api/routes/{route_id}` | Delete a route |

### Real-Time Bus Location

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/bus-locations-realtime` | Get all live bus positions |
| `POST` | `/api/bus-locations-realtime/update` | Push bus location (driver-only) |
| `POST` | `/api/bus-eta` | Calculate ETA for a bus to a stop |
| **WS** | `/ws/bus-location/{bus_id}` | WebSocket: real-time location stream |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/users` | List all users (paginated) |
| `GET` | `/api/users/{user_id}` | Get user by ID |
| `GET` | `/api/users/{user_id}/profile` | Get full profile |
| `PATCH` | `/api/users/{user_id}/profile` | Update profile |
| `POST` | `/api/users/{user_id}/reset-password` | Reset password |
| `POST` | `/api/users/{user_id}/2fa` | Toggle 2FA |
| `DELETE` | `/api/users/{user_id}` | Admin: delete user |
| `PATCH` | `/api/users/{user_id}/block` | Block/unblock user |
| `PATCH` | `/api/users/{user_id}/role` | Update user role |
| `GET` | `/api/users/{user_id}/rewards` | Get reward points |

### SOS & Incidents

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/sos` | Send SOS alert |
| `POST` | `/api/incident` | Report incident (with photo) |
| `GET` | `/api/sos-reports` | List all SOS reports |
| `PATCH` | `/api/sos-reports/{report_id}` | Update SOS status |
| `GET` | `/api/incident-reports` | List all incident reports |
| `PATCH` | `/api/incident-reports/{report_id}` | Update incident status |

### Feedback

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/feedback` | List feedback (paginated) |
| `POST` | `/api/feedback` | Submit feedback |
| `PATCH` | `/api/feedback/{id}/status` | Update feedback status |
| `GET` | `/api/feedback/stats` | Feedback statistics |

### Lost & Found

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/lostfound` | List all items |
| `POST` | `/api/lostfound` | Report lost/found item |
| `PATCH` | `/api/lostfound/{item_id}/status` | Update item status |
| `DELETE` | `/api/lostfound/{item_id}` | Delete item |

### Other Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/analytics` | Admin dashboard analytics |
| `GET` | `/api/user-dashboard-analytics` | User dashboard stats |
| `POST` | `/api/notifications/send` | Send notification |
| `POST` | `/api/drivers/status` | Update driver status |
| `POST` | `/api/timetable/upload` | Upload timetable PDF |
| `GET` | `/api/timetable/{filename}` | Download timetable |
| `POST` | `/api/batch-upload/{data_type}` | Batch import data |
| `GET` | `/api/open/bus-locations` | **Public:** live bus locations |
| `GET` | `/api/reverse-geocode` | Reverse geocode lat/lon |
| `POST` | `/api/contact` | Submit contact form |
| `POST` | `/api/sms-webhook` | Twilio SMS webhook |
| `GET` | `/api/health` | Health check |

---

## 🗂️ Project Structure

```
Busora/
├── docker-compose.yml          # Multi-service orchestration
├── package.json                # Root workspace (Firebase dep)
├── README.md                   # ← You are here
│
├── backend/                    # 🐍 FastAPI Backend
│   ├── Dockerfile              # Python 3.13 Alpine container
│   ├── requirements.txt        # Python dependencies
│   ├── serviceAccountKey.json  # Firebase credentials (git-ignored)
│   └── app/
│       ├── main.py             # App entry point, middleware, routers
│       ├── firebase.py         # Firebase Admin SDK init
│       ├── middleware.py        # HTTPS redirect middleware
│       ├── rate_limit.py       # SlowAPI rate limiter config
│       ├── email_utils.py      # SMTP email sender + templates
│       ├── email_templates/    # Jinja2 HTML email templates
│       │   ├── otp_email.html
│       │   ├── welcome.html
│       │   ├── sos_admin.html
│       │   └── ...
│       ├── models/             # Pydantic request/response models
│       │   ├── user.py
│       │   └── feedback.py
│       ├── routes/             # API route handlers (21 modules)
│       │   ├── auth.py         # Register, login, refresh, logout
│       │   ├── otp.py          # OTP send/verify
│       │   ├── buses.py        # Bus CRUD + assignments
│       │   ├── routes.py       # Route CRUD
│       │   ├── bus_location_ws.py  # WebSocket endpoint
│       │   ├── sos.py          # SOS & incident reporting
│       │   ├── analytics.py    # Admin analytics
│       │   └── ...
│       ├── services/           # Business logic layer
│       │   ├── user_service.py
│       │   └── bus_info.py
│       └── utils/              # Helpers (JWT, token blacklist, env)
│           ├── jwt_utils.py
│           ├── token_blacklist.py
│           └── env_loader.py
│
├── frontend/                   # ⚛️ React + TypeScript Web App
│   ├── Dockerfile              # Multi-stage build (Node → Nginx)
│   ├── nginx.conf              # SPA-friendly Nginx config
│   ├── vite.config.ts          # Vite + PWA + chunk splitting
│   ├── vercel.json             # Vercel SPA rewrites
│   ├── tailwind.config.js      # Tailwind CSS configuration
│   ├── pwa-manifest.json       # PWA manifest
│   └── src/
│       ├── App.tsx             # Route definitions + lazy loading
│       ├── config.ts           # Centralized API URL config
│       ├── main.tsx            # React entry point
│       ├── index.css           # Global styles
│       ├── components/
│       │   ├── Admin/          # Admin panels (users, buses)
│       │   ├── Auth/           # Login, Register, ResetPassword
│       │   ├── BusTracking/    # Live map & tracking
│       │   ├── Dashboard/      # User & Admin dashboards
│       │   ├── Feedback/       # Feedback form & management
│       │   ├── HomePage/       # Landing page / Hero
│       │   ├── Lost and Found/ # Lost item reporting
│       │   ├── Layout/         # App shell & nav
│       │   ├── Profile/        # User profile page
│       │   ├── Reward/         # Gamification / rewards
│       │   ├── notification/   # Notification components
│       │   ├── 3D/             # Three.js visual elements
│       │   ├── Contact/        # Contact form
│       │   └── Common/         # Shared components
│       ├── contexts/           # React context providers (Auth)
│       ├── pages/              # Static pages (About, FAQ, Privacy)
│       ├── types/              # TypeScript type definitions
│       ├── lib/                # Utility libraries
│       └── assets/             # Static assets (images, icons)
│
└── driver_app/                 # 📱 Flutter Driver App
    ├── pubspec.yaml            # Flutter dependencies
    ├── android/                # Android platform files
    ├── ios/                    # iOS platform files
    ├── web/                    # Web platform files
    ├── assets/icon/            # App icon assets
    └── lib/
        ├── main.dart           # App entry point
        ├── config.dart         # API URL configuration
        ├── models/             # Data models
        ├── screens/            # UI screens
        ├── services/           # API & location services
        └── theme/              # App theming
```

---

## 🤝 Contributing

Contributions are welcome! Follow these steps:

### 1. Fork & Clone

```bash
git clone https://github.com/<your-username>/Busora.git
cd Busora
```

### 2. Create a Branch

Use the following naming convention:

| Type | Branch Name |
|------|-------------|
| Feature | `feature/short-description` |
| Bug fix | `fix/short-description` |
| Docs | `docs/short-description` |
| Refactor | `refactor/short-description` |

```bash
git checkout -b feature/your-feature-name
```

### 3. Make Changes

- Follow existing code style and conventions.
- **Python:** Follow PEP 8. Use type hints where possible.
- **TypeScript/React:** Use functional components, hooks, and strict types.
- **Flutter/Dart:** Follow effective Dart guidelines.
- Keep commits small and descriptive.

### 4. Commit & Push

```bash
git add .
git commit -m "feat: add bus arrival notifications"
git push origin feature/your-feature-name
```

Use [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Usage |
|--------|-------|
| `feat:` | New feature |
| `fix:` | Bug fix |
| `docs:` | Documentation |
| `style:` | Formatting (no logic change) |
| `refactor:` | Code restructuring |
| `test:` | Adding/updating tests |
| `chore:` | Tooling, deps, config |

### 5. Open a Pull Request

- Target the `main` branch.
- Fill out the PR template with a clear description.
- Reference any related issues (e.g., `Closes #42`).
- Ensure all checks pass before requesting review.

---

## 🧪 Testing

### Backend

```bash
cd backend

# Activate virtual environment
source venv/bin/activate  # or venv\Scripts\activate on Windows

# Run tests with pytest
pytest

# Run with coverage
pytest --cov=app --cov-report=html
```

### Frontend

```bash
cd frontend

# Run linting
npm run lint

# Run build (type-check + compile)
npm run build
```

### Driver App

```bash
cd driver_app

# Run Flutter tests
flutter test

# Run a specific test file
flutter test test/widget_test.dart

# Analyze code
flutter analyze
```

---

## 🗺️ Roadmap

- [x] Live bus tracking with WebSocket
- [x] JWT authentication with refresh tokens
- [x] Admin dashboard (buses, routes, users, analytics)
- [x] SOS & incident reporting system
- [x] Lost & found module
- [x] Email OTP verification
- [x] Driver companion app (Flutter)
- [x] Progressive Web App (PWA) support
- [x] i18n / multi-language support
- [x] Batch upload (CSV import)
- [x] Open Data API
- [ ] ML-powered ETA predictions (TensorFlow / Scikit-Learn)
- [ ] Route optimization using traffic data
- [ ] Passenger count estimation
- [ ] Multi-city / multi-agency support
- [ ] Fare calculation & payment integration
- [ ] Push notifications via Firebase Cloud Messaging
- [ ] Offline mode for driver app
- [ ] Accessibility audit (WCAG 2.1 AA)
- [ ] End-to-end & integration test suites
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Kubernetes deployment manifests

---

## 📄 License & Author

### License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2025 Selvaaaaaaa

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Author

**Selvaaaaaaa** — [@Selvaaaaaaa](https://github.com/Selvaaaaaaa)

---

<p align="center">
  <sub>Built with ❤️ for smarter public transit</sub>
</p>
