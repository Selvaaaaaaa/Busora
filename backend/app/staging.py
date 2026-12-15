"""Validate explicitly supplied, isolated staging resources before SDK startup."""
import json
import re
from urllib.parse import urlsplit


def validate(env):
    try:
        approved = json.loads(env["BUSORA_STAGING_ALLOWLIST"])
        project = approved["project"]
        origin = approved["frontend"]
        api = approved["backend"]
        redis = urlsplit(env["REDIS_URL"])
        key = json.loads(env["FIREBASE_KEY"])
        valid = (
            env["ENV"] == "staging"
            and re.fullmatch(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", project)
            and project != "busora-24179"
            and key["project_id"] == project
            and key["client_email"].endswith("@" + project + ".iam.gserviceaccount.com")
            and env["FIREBASE_DATABASE_URL"].rstrip("/") == approved["database"]
            and re.fullmatch(r"https://" + project + r"-default-rtdb(?:\.[a-z0-9-]+\.firebasedatabase\.app|\.firebaseio\.com)", approved["database"])
            and not env.get("FIREBASE_STORAGE_BUCKET")
            and not any(env.get(k) for k in ("FIREBASE_DATABASE_EMULATOR_HOST", "FIRESTORE_EMULATOR_HOST", "ALLOWED_ORIGIN_REGEX"))
            and redis.scheme == "rediss" and redis.hostname == approved["redis"]
            and re.fullmatch(r"[a-z0-9-]+\.upstash\.io", approved["redis"])
            and redis.port == 6379 and redis.password and not redis.query and not redis.fragment
            and origin == env["ALLOWED_ORIGINS"] and origin not in ("https://busora.vercel.app", "https://bustracking-dun.vercel.app")
            and re.fullmatch(r"https://[a-z0-9-]+\.vercel\.app", origin)
            and re.fullmatch(r"https://[a-z0-9-]+\.onrender\.com/api", api)
            and api != "https://bustracking-oxby.onrender.com/api"
            and env["EMAIL_HOST"] == "sandbox.smtp.mailtrap.io"
            and env["EMAIL_PORT"] in ("2525", "587")
            and env["EMAIL_USERNAME"].strip() and env["EMAIL_PASSWORD"].strip()
            and env["EMAIL_SENDER"].endswith("@example.invalid")
            and env["ADMIN_EMAIL"].endswith("@example.invalid")
            and len(env["SECRET_KEY"]) >= 32
        )
    except (KeyError, TypeError, ValueError, AttributeError):
        valid = False
    if not valid:
        raise RuntimeError("Staging service configuration is incomplete or outside the approved allowlist.")
