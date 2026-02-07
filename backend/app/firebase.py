import json
import os
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore, db, storage

# Load .env from backend root (handles Windows paths)

BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
env_path = os.path.join(BACKEND_ROOT, '.env')
print(f"[firebase.py] Loading .env from: {env_path}")
load_dotenv(env_path)

FIREBASE_KEY = os.environ.get('FIREBASE_KEY')
if not FIREBASE_KEY:
    raise RuntimeError("FIREBASE_KEY is not set")

FIREBASE_DATABASE_URL = os.environ.get('FIREBASE_DATABASE_URL')
if not FIREBASE_DATABASE_URL:
    raise RuntimeError("FIREBASE_DATABASE_URL is not set")

FIREBASE_STORAGE_BUCKET = os.environ.get('FIREBASE_STORAGE_BUCKET', 'your-bucket.appspot.com')

firebase_json = json.loads(FIREBASE_KEY)
cred = credentials.Certificate(firebase_json)
firebase_admin.initialize_app(cred, {
    "storageBucket": FIREBASE_STORAGE_BUCKET,
    "databaseURL": FIREBASE_DATABASE_URL
})

firestore_db = firestore.client()
realtime_db = db.reference()
bucket = storage.bucket()
