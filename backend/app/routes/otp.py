from google.cloud.firestore_v1.base_query import FieldFilter
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr
from enum import Enum
import secrets
import time
import threading
import hashlib
import hmac
import logging
from typing import Tuple

from app.firebase import firestore_db
from app.email_utils import send_otp_email
from app.utils.auth import hash_password
from app.utils.password_policy import validate_password
from google.cloud.firestore import transactional

router = APIRouter()
logger = logging.getLogger(__name__)

# ================= OTP HASHING (NO BCRYPT) =================

def hash_otp(otp: str) -> str:
    return hashlib.sha256(otp.encode()).hexdigest()

def verify_otp_hash(otp: str, hashed_otp: str) -> bool:
    return hmac.compare_digest(hash_otp(otp), hashed_otp)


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


def reserve_otp(transaction, ref, limit_ref, challenge, now, resend):
    previous = ref.get(transaction=transaction)
    limit = limit_ref.get(transaction=transaction)
    if resend and not previous.exists:
        return None
    last_issue = max(
        previous.to_dict().get("created_at", 0) if previous.exists else 0,
        limit.to_dict().get("created_at", 0) if limit.exists else 0,
    )
    wait = max(0, RESEND_COOLDOWN - (now - last_issue))
    if not wait:
        transaction.set(ref, challenge)
        transaction.set(limit_ref, {"created_at": now})
    return wait


def issue_otp(data: SendOtpRequest, request: Request, *, resend: bool):
    if data.purpose == OtpPurpose.register:
        query = firestore_db.collection("users").where(filter=FieldFilter("email", "==", data.email))
        if any(query.limit(1).stream()):
            raise HTTPException(409, error_response("ALREADY_REGISTERED", "Email already registered", "email"))

    now = int(time.time())
    otp = str(100000 + secrets.randbelow(900000))
    key, _ = build_otp_limit_key(data, request)
    ref = firestore_db.collection(OTP_COLLECTION).document(data.email)
    limit_ref = firestore_db.collection(OTP_RATE_LIMIT_COLLECTION).document(to_doc_id(key))
    challenge = {"otp": hash_otp(otp), "purpose": data.purpose.value, "created_at": now, "attempts": 0}
    wait = transactional(reserve_otp)(firestore_db.transaction(), ref, limit_ref, challenge, now, resend)
    if wait is None:
        raise HTTPException(404, error_response("OTP_NOT_FOUND", "Request OTP first", "email"))
    if wait:
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many OTP requests. Please wait before trying again.", "retry_after_seconds": wait},
            headers={"Retry-After": str(wait)},
        )
    send_otp_email(data.email, data.email.split("@")[0], otp, data.purpose)
    return {"success": True, "message": "OTP resent" if resend else "OTP sent"}


@router.post("/send-otp")
def send_otp(data: SendOtpRequest, request: Request):
    return issue_otp(data, request, resend=False)


@router.post("/resend-otp")
def resend_otp(data: SendOtpRequest, request: Request):
    return issue_otp(data, request, resend=True)


# ================= VERIFY OTP =================

def check_otp(transaction, ref, data: VerifyOtpRequest, now: int, registration_proof: str | None):
    document = ref.get(transaction=transaction)
    if not document.exists:
        return 404, "OTP_NOT_FOUND", "OTP not found", "email"
    challenge = document.to_dict()
    if challenge.get("purpose") != data.purpose.value:
        return 400, "PURPOSE_MISMATCH", "OTP purpose mismatch", "purpose"
    if now - challenge.get("created_at", 0) > OTP_EXPIRY:
        return 401, "OTP_EXPIRED", "OTP expired", "otp"
    if registration_proof and challenge.get("registration_proof_hash"):
        return 409, "OTP_USED", "Request a new code to verify again", "otp"
    attempts = challenge.get("attempts", 0)
    if attempts >= MAX_OTP_ATTEMPTS:
        return 429, "OTP_LOCKED", "Too many attempts", "otp"
    if not verify_otp_hash(data.otp, challenge.get("otp", "")):
        transaction.update(ref, {"attempts": attempts + 1, "last_attempt_at": now})
        return 401, "OTP_INVALID", "Invalid OTP", "otp"
    updates = {"otp_verified": True, "verified_at": now, "last_attempt_at": now}
    if registration_proof:
        updates["registration_proof_hash"] = hash_otp(registration_proof)
    transaction.update(ref, updates)
    return None


@router.post("/verify-otp")
def verify_otp(data: VerifyOtpRequest, response: Response):
    ref = firestore_db.collection(OTP_COLLECTION).document(data.email)
    proof = secrets.token_urlsafe(32) if data.purpose == OtpPurpose.register else None
    failure = transactional(check_otp)(firestore_db.transaction(), ref, data, int(time.time()), proof)
    if failure:
        status, code, message, field = failure
        raise HTTPException(status, error_response(code, message, field))
    response.headers["Cache-Control"] = "no-store"
    result = {"success": True, "message": "OTP verified"}
    if proof:
        result["registration_proof"] = proof
    return result


def consume_recovery_code(transaction, otp_ref, user_ref, otp: str, password_hash: str, now: int):
    doc = otp_ref.get(transaction=transaction)
    user = user_ref.get(transaction=transaction)
    challenge = doc.to_dict() if doc.exists else {}
    if (
        not user.exists
        or challenge.get("purpose") != OtpPurpose.forgot_password.value
        or now - challenge.get("created_at", 0) > OTP_EXPIRY
    ):
        return 401
    attempts = challenge.get("attempts", 0)
    if attempts >= MAX_OTP_ATTEMPTS:
        return 429
    if not verify_otp_hash(otp, challenge.get("otp", "")):
        transaction.update(otp_ref, {"attempts": attempts + 1})
        return 401
    transaction.update(user_ref, {"password": password_hash, "session_version": (user.to_dict().get("session_version") or 0) + 1})
    transaction.delete(otp_ref)
    return 200


@router.post("/reset-password")
def reset_forgotten_password(data: ResetPasswordRequest):
    from app.services.user_service import get_user_by_email

    validate_password(data.new_password)
    if len(data.new_password.encode("utf-8")) > 72:
        raise HTTPException(400, "Password must be at most 72 bytes")
    user = get_user_by_email(data.email)
    if not user or user.get("isActive") is False or user.get("blocked"):
        raise HTTPException(401, "Invalid or expired recovery code")
    result = transactional(consume_recovery_code)(
        firestore_db.transaction(),
        firestore_db.collection(OTP_COLLECTION).document(data.email),
        firestore_db.collection("users").document(user["id"]),
        data.otp,
        hash_password(data.new_password),
        int(time.time()),
    )
    if result != 200:
        raise HTTPException(result, "Invalid or expired recovery code" if result == 401 else "Too many attempts")
    return {"success": True, "message": "Password reset successful"}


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
