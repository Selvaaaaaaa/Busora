from google.cloud.firestore_v1.base_query import FieldFilter
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr
from enum import Enum
import random
import time
import threading
import hashlib
import logging
from typing import Tuple

from app.firebase import firestore_db
from app.email_utils import send_otp_email
from app.utils.auth import hash_password

router = APIRouter()
logger = logging.getLogger(__name__)

# ================= OTP HASHING (NO BCRYPT) =================

def hash_otp(otp: str) -> str:
    return hashlib.sha256(otp.encode()).hexdigest()

def verify_otp_hash(otp: str, hashed_otp: str) -> bool:
    return hashlib.sha256(otp.encode()).hexdigest() == hashed_otp


# ================= ENUM =================

class OtpPurpose(str, Enum):
    register = "register"
    forgot_password = "forgot_password"
    twofa = "2fa"


# ================= MODELS =================

class SendOtpRequest(BaseModel):
    email: EmailStr
    purpose: OtpPurpose

class VerifyOtpRequest(BaseModel):
    email: EmailStr
    otp: str
    purpose: OtpPurpose

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str


# ================= CONSTANTS =================

OTP_COLLECTION = "otp_temp"
OTP_RATE_LIMIT_COLLECTION = "otp_rate_limits"
OTP_EXPIRY = 300
RESEND_COOLDOWN = 60
MAX_OTP_ATTEMPTS = 3


def error_response(code: str, message: str, field: str = None):
    resp = {"success": False, "code": code, "message": message}
    if field:
        resp["field"] = field
    return resp


def get_client_ip(request: Request) -> str:
    forwarded_for = (request.headers.get("x-forwarded-for") or "").strip()
    if forwarded_for:
        first_ip = forwarded_for.split(",", 1)[0].strip()
        if first_ip:
            return first_ip

    if request.client and request.client.host:
        return request.client.host

    return "unknown"


def build_otp_limit_key(data: SendOtpRequest, request: Request) -> Tuple[str, str]:
    raw_identifier = getattr(data, "email", None) or getattr(data, "phone", None) or ""
    identifier = str(raw_identifier).strip().lower()
    if not identifier:
        identifier = "unknown"

    client_ip = get_client_ip(request).strip().lower() or "unknown"
    return f"{identifier}|{client_ip}", client_ip


def to_doc_id(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode()).hexdigest()


# ================= SEND OTP =================

@router.post("/send-otp")
def send_otp(data: SendOtpRequest, request: Request):
    try:
        # ✅ Support both new and legacy Firestore query styles
        users_ref = firestore_db.collection("users")
        try:
            users = users_ref.where(
                filter=FieldFilter("email", "==", data.email)
            ).stream()
        except TypeError:
            users = users_ref.where("email", "==", data.email).stream()

        user_exists = any(users)

        if data.purpose == OtpPurpose.register and user_exists:
            raise HTTPException(
                status_code=409,
                detail=error_response("ALREADY_REGISTERED", "Email already registered", "email")
            )

        now = int(time.time())
        composite_key, client_ip = build_otp_limit_key(data, request)
        key_doc_ref = firestore_db.collection(OTP_RATE_LIMIT_COLLECTION).document(to_doc_id(composite_key))
        existing_limit = key_doc_ref.get()
        if existing_limit.exists:
            prev_limit = existing_limit.to_dict()
            elapsed = now - int(prev_limit.get("created_at", 0))
            if elapsed < RESEND_COOLDOWN:
                wait = RESEND_COOLDOWN - elapsed
                logger.warning(
                    "OTP send limited key=%s ip=%s wait_seconds=%s",
                    composite_key,
                    client_ip,
                    wait,
                )
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Too many OTP requests. Please wait before trying again.",
                        "retry_after_seconds": wait,
                    },
                    headers={"Retry-After": str(wait)},
                )

        doc_ref = firestore_db.collection(OTP_COLLECTION).document(data.email)
        existing = doc_ref.get()

        if existing.exists:
            prev = existing.to_dict()
            elapsed = now - prev.get("created_at", 0)
            if elapsed < RESEND_COOLDOWN:
                wait = RESEND_COOLDOWN - elapsed
                logger.warning(
                    "OTP send limited key=%s ip=%s wait_seconds=%s",
                    composite_key,
                    client_ip,
                    wait,
                )
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Too many OTP requests. Please wait before trying again.",
                        "retry_after_seconds": wait,
                    },
                    headers={"Retry-After": str(wait)},
                )

        otp = str(random.randint(100000, 999999))
        hashed_otp = hash_otp(otp)

        doc_ref.set({
            "otp": hashed_otp,
            "purpose": data.purpose,
            "created_at": now,
            "attempts": 0
        })
        key_doc_ref.set(
            {
                "created_at": now,
                "updated_at": now,
                "email": data.email.lower(),
                "client_ip": client_ip,
                "purpose": str(data.purpose),
            }
        )

        # ✅ Direct call so errors are visible
        name = data.email.split("@")[0]
        print("🔥 CALLING EMAIL FUNCTION")
        send_otp_email(data.email, name, otp, data.purpose)
        print("🔥 EMAIL FUNCTION FINISHED")

        return {"success": True, "message": "OTP sent"}

    except HTTPException:
        raise
    except Exception as e:
        print("❌ OTP ERROR:", e)
        raise HTTPException(
            status_code=500,
            detail=error_response("SERVER_ERROR", str(e))
        )


# ================= RESEND OTP =================

@router.post("/resend-otp")
def resend_otp(data: SendOtpRequest):
    try:
        now = int(time.time())
        doc_ref = firestore_db.collection(OTP_COLLECTION).document(data.email)
        existing = doc_ref.get()

        if not existing.exists:
            raise HTTPException(
                status_code=404,
                detail=error_response("OTP_NOT_FOUND", "Request OTP first", "email")
            )

        otp = str(random.randint(100000, 999999))
        hashed_otp = hash_otp(otp)

        doc_ref.set({
            "otp": hashed_otp,
            "purpose": data.purpose,
            "created_at": now,
            "attempts": 0
        })

        name = data.email.split("@")[0]
        print("🔥 CALLING EMAIL FUNCTION (RESEND)")
        send_otp_email(data.email, name, otp, data.purpose)
        print("🔥 EMAIL FUNCTION FINISHED (RESEND)")

        return {"success": True, "message": "OTP resent"}

    except HTTPException:
        raise
    except Exception as e:
        print("❌ RESEND OTP ERROR:", e)
        raise HTTPException(
            status_code=500,
            detail=error_response("SERVER_ERROR", str(e))
        )


# ================= VERIFY OTP =================

@router.post("/verify-otp")
def verify_otp(data: VerifyOtpRequest):
    try:
        now = int(time.time())
        doc_ref = firestore_db.collection(OTP_COLLECTION).document(data.email)
        otp_doc = doc_ref.get()

        if not otp_doc.exists:
            raise HTTPException(
                status_code=404,
                detail=error_response("OTP_NOT_FOUND", "OTP not found", "email")
            )

        otp_data = otp_doc.to_dict()

        if otp_data.get("purpose") != data.purpose:
            raise HTTPException(
                status_code=400,
                detail=error_response("PURPOSE_MISMATCH", "OTP purpose mismatch", "purpose")
            )

        if now - otp_data.get("created_at", 0) > OTP_EXPIRY:
            doc_ref.delete()
            raise HTTPException(
                status_code=401,
                detail=error_response("OTP_EXPIRED", "OTP expired", "otp")
            )

        attempts = otp_data.get("attempts", 0)
        if attempts >= MAX_OTP_ATTEMPTS:
            doc_ref.delete()
            raise HTTPException(
                status_code=429,
                detail=error_response("OTP_LOCKED", "Too many attempts", "otp")
            )

        if not verify_otp_hash(data.otp, otp_data.get("otp", "")):
            doc_ref.update({"attempts": attempts + 1, "last_attempt_at": now})
            raise HTTPException(
                status_code=401,
                detail=error_response("OTP_INVALID", "Invalid OTP", "otp")
            )

        doc_ref.update({
            "otp_verified": True,
            "verified_at": now,
            "attempts": attempts,
            "last_attempt_at": now
        })

        return {"success": True, "message": "OTP verified"}

    except HTTPException:
        raise
    except Exception as e:
        print("❌ VERIFY OTP ERROR:", e)
        raise HTTPException(
            status_code=500,
            detail=error_response("SERVER_ERROR", str(e))
        )


# ================= CLEANUP TASK (required by main.py) =================

def cleanup_expired_otps():
    while True:
        try:
            now = int(time.time())
            otp_docs = firestore_db.collection(OTP_COLLECTION).stream()
            for doc in otp_docs:
                data = doc.to_dict()
                if now - data.get("created_at", 0) > OTP_EXPIRY:
                    firestore_db.collection(OTP_COLLECTION).document(doc.id).delete()
        except Exception as e:
            print(f"[ERROR] OTP cleanup failed: {e}")

        time.sleep(60)


def start_cleanup_task():
    thread = threading.Thread(target=cleanup_expired_otps, daemon=True)
    thread.start()
