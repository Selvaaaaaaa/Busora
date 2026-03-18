# Busora Frontend

Web dashboard for Busora, built with React and Vite.

## Current Stage

Implemented now:
- Core auth screens and protected routes
- Bus tracking and route-related views
- Admin workflows for core management tasks
- API integration with backend endpoints

In progress:
- UI cleanup and consistency improvements
- Smaller performance optimizations
- Test and documentation updates

## Stack

- React
- TypeScript
- Vite
- Tailwind CSS

## Project Structure

```text
frontend/
  src/
    components/
    contexts/
    lib/
    config.ts
    constants.ts
    types/
  package.json
  README.md
```

## Run Locally

```bash
cd frontend
npm install
npm run dev
```

Default dev URL:
- http://localhost:5173

## Environment

Create local env values as needed:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_WS_BASE_URL=ws://127.0.0.1:8000
```

Restart dev server after changing env files.

## Build

```bash
npm run build
npm run preview
```
