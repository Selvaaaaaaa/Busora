# Busora Backend

Backend API for Busora, built with FastAPI.

## Current Stage

Implemented now:
- Auth endpoints (OTP + JWT flow)
- User, bus, route, feedback, and analytics routes
- Driver status and location update endpoints
- Firebase integration for project data
- Input validation and basic security middleware

In progress:
- Endpoint cleanup and consistency
- Additional test coverage
- Documentation updates

## Stack

- Python
- FastAPI
- Uvicorn
- Firebase Admin SDK
- Redis (where configured)

## Project Structure

```text
backend/
  app/
    main.py
    firebase.py
    email_utils.py
    middleware.py
    rate_limit.py
    routes/
    services/
    models/
    utils/
    email_templates/
  requirements.txt
  README.md
```

## Run Locally

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
# this is running comment for backend
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API docs:
- http://127.0.0.1:8000/docs

## Environment

Use backend/.env.example as the baseline for local configuration.

Typical values include:
- Firebase key and project settings
- JWT/secret values
- Allowed origins
- Redis URL
- Email settings (if enabled)

## Notes

- Do not commit real secrets.
- Keep service account credentials outside version control.
- For local frontend access, allow http://localhost:5173 and http://127.0.0.1:5173.
