import json
import os
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore, db, storage

# Load .env from backend root (handles Windows paths)

BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
env_path = os.path.join(BACKEND_ROOT, '.env')
if os.getenv("ENV") != "staging":
    load_dotenv(env_path)

FIREBASE_KEY = os.environ.get('FIREBASE_KEY')
if not FIREBASE_KEY:
    raise RuntimeError("FIREBASE_KEY is not set")

FIREBASE_DATABASE_URL = os.environ.get('FIREBASE_DATABASE_URL')
if not FIREBASE_DATABASE_URL:
    raise RuntimeError("FIREBASE_DATABASE_URL is not set")

FIREBASE_STORAGE_BUCKET = os.environ.get('FIREBASE_STORAGE_BUCKET', 'your-bucket.appspot.com')

raw_firebase_key = FIREBASE_KEY.strip()
# Allow env vars wrapped in quotes
if (raw_firebase_key.startswith('"') and raw_firebase_key.endswith('"')) or (
    raw_firebase_key.startswith("'") and raw_firebase_key.endswith("'")
):
    raw_firebase_key = raw_firebase_key[1:-1].strip()

try:
    firebase_json = json.loads(raw_firebase_key)
except json.JSONDecodeError as exc:
    raise RuntimeError(
        "FIREBASE_KEY is not valid JSON. Ensure it contains the full service account JSON on one line."
    ) from exc
cred = credentials.Certificate(firebase_json)
firebase_admin.initialize_app(cred, {
    "storageBucket": None if os.getenv("ENV") == "staging" else FIREBASE_STORAGE_BUCKET,
    "databaseURL": FIREBASE_DATABASE_URL
})

firestore_db = firestore.client()
realtime_db = db.reference()
bucket = None if os.getenv("ENV") == "staging" else storage.bucket()
