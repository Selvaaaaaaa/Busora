from fastapi import APIRouter, HTTPException, status, Depends, Request, Response
from app.rate_limit import limiter
from app.models.user import user_profile
from app.services import user_service
from pydantic import EmailStr, BaseModel, Field
import secrets
import hashlib
from app.utils.auth import verify_password, hash_password
from app.firebase import firestore_db
from app.utils.jwt_utils import REFRESH_TOKEN_EXPIRE_DAYS, create_access_token, create_refresh_token, verify_token
from app.utils.token_blacklist import blacklist
from app.utils.password_policy import validate_password
from app.utils.audit_log import log_action
import uuid
from datetime import datetime
import threading
import time
from app.routes.otp import MAX_OTP_ATTEMPTS, OTP_EXPIRY, OtpPurpose, hash_otp
from app.email_utils import send_otp_email
from google.cloud.firestore import transactional

router = APIRouter()


def _send_welcome_email_async(first_name: str, last_name: str, email: str) -> None:
    """Send welcome email in a daemon thread so register response is not blocked."""

    def _send() -> None:
        try:
            from app.email_utils import send_template_email

            send_template_email(
                to_email=email,
                subject="Welcome to Busora Public Transport!",
                template_name="welcome.html",
                context={
                    "name": f"{first_name} {last_name}",
                    "email": email,
                },
            )
        except Exception as e:
            print(f"Failed to send welcome email: {e}")

    threading.Thread(target=_send, daemon=True).start()

class LoginRequest(BaseModel):
    email: EmailStr = Field(..., example="user@example.com")
    password: str = Field(..., min_length=8)
    driver_session_key: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{43}$")
    second_factor_code: str | None = Field(default=None, pattern=r"^[0-9]{6}$")
    cookie_session: bool = False

class RefreshTokenRequest(BaseModel):
    refresh_token: str


class DriverTokenRequest(RefreshTokenRequest):
    session_key: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    
class RegisterRequest(BaseModel):
    firstName: str
    lastName: str
    email: EmailStr
    password: str
    phone: str = None
    registration_proof: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    cookie_session: bool = False

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    user: dict

def set_session_cookies(response: Response, refresh_token: str) -> None:
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(
        "refresh_token", refresh_token, httponly=True, secure=True, samesite="lax",
        max_age=60 * 60 * 24 * 7, path="/api/auth",
    )
    response.set_cookie(
        "csrf_token", secrets.token_urlsafe(32), secure=True, samesite="lax",
        max_age=60 * 60 * 24 * 7, path="/",
    )


def create_verified_account(transaction, otp_ref, user_ref, log_ref, user_data, audit_data, proof):
    otp_doc = otp_ref.get(transaction=transaction)
    challenge = otp_doc.to_dict() if otp_doc.exists else {}
    if (
        not challenge.get("otp_verified")
        or challenge.get("purpose") != OtpPurpose.register.value
        or time.time() - challenge.get("created_at", 0) > OTP_EXPIRY
        or not secrets.compare_digest(challenge.get("registration_proof_hash", ""), hash_otp(proof))
    ):
        raise HTTPException(400, "Please verify your email with OTP before registering.")
    user_service.require_available_email(transaction, user_data["email"])
    user_data["email"] = user_data["email"].casefold()
    transaction.create(user_ref, user_data)
    transaction.delete(otp_ref)
    transaction.create(log_ref, audit_data)


def check_login_factor(transaction, ref, submitted: str | None, issued: str, now: int) -> str:
    snapshot = ref.get(transaction=transaction)
    challenge = snapshot.to_dict() if snapshot.exists else {}
    if (
        not challenge or now - challenge.get("created_at", 0) >= OTP_EXPIRY
        or (submitted is None and challenge.get("used"))
    ):
        transaction.set(ref, {"code": hash_otp(issued), "created_at": now, "attempts": 0})
        return "issued"
    if submitted is None:
        return "required"
    if challenge["attempts"] >= MAX_OTP_ATTEMPTS:
        return "locked"
    if challenge.get("used"):
        return "required"
    if not secrets.compare_digest(challenge["code"], hash_otp(submitted)):
        transaction.update(ref, {"attempts": challenge["attempts"] + 1})
        return "invalid"
    transaction.update(ref, {"used": True})
    return "accepted"


def require_login_factor(user: dict, submitted: str | None):
    ref = firestore_db.collection("login_otp").document(user["id"])
    code = f"{secrets.randbelow(1_000_000):06}"
    result = transactional(check_login_factor)(firestore_db.transaction(), ref, submitted, code, int(time.time()))
    if result == "issued":
        send_otp_email(user["email"], user.get("firstName") or "Driver or passenger", code, "login_2fa")
    if result in {"issued", "required"}:
        raise HTTPException(428, "Enter the sign-in code sent to your email.")
    if result == "locked":
        raise HTTPException(429, "Too many attempts. Wait for the sign-in code to expire before restarting.")
    if result != "accepted":
        raise HTTPException(401, "Invalid sign-in code")


@router.post("/register", response_model=TokenResponse, response_model_exclude_none=True, tags=["Auth"])
@limiter.limit("3/minute")
def register(data: RegisterRequest, request: Request, response: Response):
    """
    Register a new user after OTP verification.
    Args:
        data (RegisterRequest): User registration fields.
        request (Request): FastAPI request object for logging.
    Returns:
        dict: JWT access/refresh tokens and user info.
    """
    existing = user_service.get_user_by_email(data.email)
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    validate_password(data.password)
    if len(data.password.encode("utf-8")) > 72:
        raise HTTPException(400, "Password must be at most 72 bytes")
    user_data = data.model_dump(exclude={"registration_proof", "cookie_session"})
    user_data["role"] = "user"
    user_data["isActive"] = True
    hashed_pw = hash_password(user_data["password"])
    user_data["password"] = hashed_pw

    user_id = str(uuid.uuid4())
    user_ref = firestore_db.collection("users").document(user_id)
    otp_ref = firestore_db.collection("otp_temp").document(data.email)
    log_ref = firestore_db.collection("audit_logs").document()
    audit_data = {
        "user_id": user_id,
        "action": "register",
        "ip": request.client.host,
        "timestamp": datetime.utcnow().isoformat()
    }
    transactional(create_verified_account)(
        firestore_db.transaction(), otp_ref, user_ref, log_ref, user_data, audit_data, data.registration_proof,
    )
    user_data["id"] = user_id

    # JWT tokens
    jti = str(uuid.uuid4())
    access_token = create_access_token({"sub": user_id, "email": data.email, "jti": jti})
    refresh_token = create_refresh_token({"sub": user_id, "email": data.email, "jti": jti})

    set_session_cookies(response, refresh_token)
    _send_welcome_email_async(data.firstName, data.lastName, data.email)

    return {"access_token": access_token, "refresh_token": None if data.cookie_session else refresh_token,
            "user": user_profile(user_data, user_id)}


@router.post("/login", response_model=TokenResponse, response_model_exclude_none=True, tags=["Auth"])
@limiter.limit("5/minute")
def login(data: LoginRequest, request: Request, response: Response):
    """
    Authenticate user and return JWT tokens.
    Args:
        data (LoginRequest): Login credentials.
        request (Request): FastAPI request object for logging.
    Returns:
        dict: JWT access/refresh tokens and user info.
    """
    try:
        user = user_service.get_user_by_email(data.email)
    except RuntimeError as exc:
        if str(exc) == "USER_LOOKUP_UNAVAILABLE":
            raise HTTPException(status_code=503, detail="Authentication service unavailable. Please try again.")
        raise
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.get("isActive") is False or user.get("blocked"):
        raise HTTPException(401, "Invalid credentials")
    user.setdefault("role", "user")
    hashed_pw = user.get("password")
    if not hashed_pw or not verify_password(data.password, hashed_pw):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if user.get("twoFAEnabled"):
        require_login_factor(user, data.second_factor_code)

    # JWT tokens with rotation
    jti = str(uuid.uuid4())
    claims = {"sub": user["id"], "email": user["email"], "jti": jti, "session_version": user.get("session_version", 0)}
    if user.get("twoFAEnabled"):
        claims["mfa"] = True
    if data.driver_session_key:
        if user.get("role") != "driver":
            raise HTTPException(403, "Driver required")
        claims.update(
            driver_session=jti,
            driver_session_exp=int(time.time()) + REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        )
    access_token = create_access_token(claims)
    if data.driver_session_key:
        claims["driver_key_hash"] = hashlib.sha256(data.driver_session_key.encode()).hexdigest()
    refresh_token = create_refresh_token(claims)

    if not data.driver_session_key:
        set_session_cookies(response, refresh_token)
    response.headers["Cache-Control"] = "no-store"

    # Audit log
    log_action(user["id"], "login", {"ip": request.client.host})

    return {"access_token": access_token, "refresh_token": None if data.cookie_session else refresh_token,
            "user": user_profile(user, user["id"])}


def driver_session_claims(data: DriverTokenRequest) -> dict:
    claims = verify_token(data.refresh_token, "refresh") or {}
    expected = hashlib.sha256(data.session_key.encode()).hexdigest()
    if (
        not claims.get("driver_session")
        or claims.get("driver_session_exp", 0) <= time.time()
        or not secrets.compare_digest(claims.get("driver_key_hash", ""), expected)
    ):
        raise HTTPException(401, "Driver session expired or revoked")
    return claims


@router.post("/driver/refresh")
def refresh_driver(data: DriverTokenRequest, response: Response):
    claims = driver_session_claims(data)
    user = user_service.get_user_by_id(claims["sub"])
    if (
        not user or user.get("role") != "driver" or user.get("isActive") is False
        or user.get("blocked") or user.get("session_version", 0) != claims.get("session_version", 0)
        or (user.get("twoFAEnabled") and claims.get("mfa") is not True)
    ):
        raise HTTPException(401, "Driver session expired or revoked")
    next_claims = {**claims, "jti": str(uuid.uuid4())}
    access_claims = {key: value for key, value in next_claims.items() if key != "driver_key_hash"}
    tokens = blacklist.rotate_driver(
        claims["driver_session"], claims["jti"], int(claims["exp"] - time.time()),
        {"access_token": create_access_token(access_claims), "refresh_token": create_refresh_token(next_claims)},
    )
    if tokens is None:
        raise HTTPException(401, "Driver session expired or revoked")
    response.headers["Cache-Control"] = "no-store"
    return tokens


@router.post("/driver/logout")
def logout_driver(data: DriverTokenRequest):
    claims = driver_session_claims(data)
    blacklist.revoke_driver(claims["driver_session"], int(claims["driver_session_exp"] - time.time()))
    return {"success": True}


@router.post("/refresh-token", tags=["Auth"])
def refresh_token_endpoint(request: Request, response: Response):
    """
    Refresh JWT access and refresh tokens using a valid refresh token from httpOnly cookie.
    """
    refresh_token = request.cookies.get("refresh_token")
    csrf_token_cookie = request.cookies.get("csrf_token")
    csrf_token_header = request.headers.get("x-csrf-token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token cookie")
    if not csrf_token_cookie or not csrf_token_header or not secrets.compare_digest(csrf_token_cookie, csrf_token_header):
        raise HTTPException(status_code=403, detail="CSRF token missing or invalid")
    payload = verify_token(refresh_token, "refresh")
    if not payload or payload.get("driver_session"):
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    user = user_service.get_user_by_id(payload["sub"])
    if not user or user.get("isActive") is False or user.get("blocked"):
        raise HTTPException(401, "Account unavailable")
    if payload.get("session_version", 0) != user.get("session_version", 0) or (
        user.get("twoFAEnabled") and payload.get("mfa") is not True
    ):
        raise HTTPException(401, "Session expired")
    jti = payload.get("jti")
    exp = payload.get("exp")
    if not jti or not blacklist.consume(jti, int(exp - time.time())):
        raise HTTPException(status_code=401, detail="Refresh token revoked")
    new_jti = str(uuid.uuid4())
    claims = {"sub": user["id"], "email": user["email"], "jti": new_jti, "session_version": user.get("session_version", 0)}
    if payload.get("mfa") is True:
        claims["mfa"] = True
    access_token = create_access_token(claims)
    new_refresh_token = create_refresh_token(claims)
    set_session_cookies(response, new_refresh_token)
    return {"access_token": access_token}


@router.post("/logout", tags=["Auth"])
def logout(request: Request, response: Response):
    """
    Logout user by blacklisting refresh token from cookie.
    """
    refresh_token = request.cookies.get("refresh_token")
    if refresh_token:
        csrf = request.cookies.get("csrf_token", "")
        if not csrf or not secrets.compare_digest(csrf, request.headers.get("x-csrf-token", "")):
            raise HTTPException(403, "CSRF token missing or invalid")
    payload = verify_token(refresh_token, "refresh") if refresh_token else None
    if payload:
        jti = payload.get("jti")
        exp = payload.get("exp")
        if jti:
            blacklist.add(jti, int(exp - time.time()))
    response.delete_cookie("refresh_token", path="/api/auth")
    response.delete_cookie("csrf_token", path="/")
    return {"success": True, "message": "Logged out."}
