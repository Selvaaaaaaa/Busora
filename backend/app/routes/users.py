
from app.email_utils import send_otp_email
import secrets
from typing import Literal
from google.cloud.firestore import transactional
from app.services import user_service
from app.utils.password_policy import validate_password
from app.utils.auth import hash_password
from app.utils.audit_log import log_action
import time

from fastapi import APIRouter, HTTPException, status, Query, Body, Depends
from app.services.user_service import verify_user_password, set_user_password
from app.firebase import firestore_db
from typing import List, Optional
from pydantic import BaseModel, EmailStr
from app.utils.permissions import require_admin, require_owner, require_owner_or_admin
from app.routes.otp import hash_otp, OTP_EXPIRY, MAX_OTP_ATTEMPTS, RESEND_COOLDOWN
from app.models.user import user_profile

router = APIRouter()


class UserProfileUpdate(BaseModel):
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    email: Optional[EmailStr] = None
    language: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    emailOtp: Optional[str] = None


class EmailChange(BaseModel):
    email: EmailStr


def issue_account_code(user_id: str, purpose: str, email: str):
    code = str(100000 + secrets.randbelow(900000))
    ref = firestore_db.collection("otp_temp").document(f"{purpose}_{user_id}")
    now = int(time.time())

    @transactional
    def reserve(transaction):
        snapshot = ref.get(transaction=transaction)
        if snapshot.exists and now - snapshot.to_dict().get("created_at", 0) < RESEND_COOLDOWN:
            raise HTTPException(429, "Wait a minute before requesting another code")
        transaction.set(ref, {"otp": hash_otp(code), "created_at": now, "email": email,
                              "purpose": purpose, "attempts": 0})

    reserve(firestore_db.transaction())
    send_otp_email(email, email.split("@")[0], code, purpose)
    return {"success": True}


def confirm_account_code(transaction, user_ref, purpose, email, code, changes=None):
    ref = firestore_db.collection("otp_temp").document(f"{purpose}_{user_ref.id}")
    record = ref.get(transaction=transaction)
    challenge = record.to_dict() if record.exists else {}
    account = user_ref.get(transaction=transaction)
    if not account.exists or challenge.get("purpose") != purpose or challenge.get("email") != email:
        return False
    if int(time.time()) - challenge["created_at"] >= OTP_EXPIRY or challenge["attempts"] >= MAX_OTP_ATTEMPTS:
        return False
    if not secrets.compare_digest(challenge["otp"], hash_otp(code)):
        transaction.update(ref, {"attempts": challenge["attempts"] + 1})
        return False
    if purpose == "email_change":
        user_service.require_available_email(transaction, email)
        transaction.update(user_ref, {**changes, "email": email.casefold(), "session_version": account.to_dict().get("session_version", 0) + 1})
    elif purpose == "delete_account" and account.to_dict().get("email") == email:
        transaction.delete(user_ref)
    else:
        return False
    transaction.delete(ref)
    return True


@router.post("/users/{user_id}/email/send-otp", dependencies=[Depends(require_owner)])
def send_change_email_code(user_id: str, data: EmailChange):
    return issue_account_code(user_id, "email_change", data.email)


@router.patch("/users/{user_id}/profile", dependencies=[Depends(require_owner)])
def update_user_profile(user_id: str, profile: UserProfileUpdate = Body(...)):
    """
    Update a user's profile fields (firstName, lastName, email, language).
    Args:
        user_id (str): User's unique ID.
        profile (UserProfileUpdate): Fields to update.
    Returns:
        dict: Success status.
    """
    user_ref = firestore_db.collection('users').document(user_id)
    account = user_ref.get()
    if not account.exists:
        raise HTTPException(404, "User not found")
    update_data = profile.model_dump(exclude_unset=True, exclude_none=True, exclude={"emailOtp"})
    if not update_data:
        raise HTTPException(400, "No valid fields to update")
    if profile.email and profile.email != account.to_dict().get("email"):
        if not profile.emailOtp or not transactional(confirm_account_code)(
            firestore_db.transaction(), user_ref, "email_change", profile.email, profile.emailOtp, update_data
        ):
            raise HTTPException(400, "Verify your new email with a valid code")
    else:
        update_data.pop("email", None)
        if update_data:
            user_ref.update(update_data)
    return {"success": True}


@router.get("/users/{user_id}", dependencies=[Depends(require_owner_or_admin)])
def get_user_by_id(user_id: str):
    """
    Retrieve a single user by their ID.
    Args:
        user_id (str): User ID to fetch.
    Returns:
        dict: User data if found.
    """
    doc_ref = firestore_db.collection('users').document(user_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    return user_profile(doc.to_dict(), doc.id)

@router.post("/users/{user_id}/delete-account/send-otp", dependencies=[Depends(require_owner)])
def send_delete_account_otp(user_id: str):
    """
    Send an OTP to the user's email for account deletion verification.
    Args:
        user_id (str): User's unique ID.
    Returns:
        dict: Success status.
    """
    user_ref = firestore_db.collection('users').document(user_id)
    doc = user_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    user = doc.to_dict()
    email = user.get('email')
    if not email:
        raise HTTPException(status_code=400, detail="User email not found")
    return issue_account_code(user_id, "delete_account", email)


# Reset user password
@router.post("/users/{user_id}/reset-password", dependencies=[Depends(require_owner)])
def reset_user_password(user_id: str, data: dict = Body(...)):
    """
    Reset a user's password after verifying the current password.
    Args:
        user_id (str): User's unique ID.
        data (dict): Contains currentPassword and newPassword.
    Returns:
        dict: Success status.
    """
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    current_password = data.get("currentPassword")
    new_password = data.get("newPassword")
    if not current_password or not new_password:
        raise HTTPException(status_code=400, detail="Missing password fields")
    # Verify current password (implement in user_service)
    if not verify_user_password(user_id, current_password):
        raise HTTPException(status_code=401, detail="Current password incorrect")
    set_user_password(user_id, new_password)
    log_action(user_id, "password_change")
    return {"success": True}


@router.post("/users/{user_id}/delete-account/password", dependencies=[Depends(require_owner)])
def delete_account_with_password(user_id: str, data: dict = Body(...)):
    """
    Delete a user account after verifying current password.
    """
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")

    current_password = data.get("currentPassword")
    if not current_password:
        raise HTTPException(status_code=400, detail="Missing currentPassword")

    if not verify_user_password(user_id, current_password):
        raise HTTPException(status_code=401, detail="Current password incorrect")

    user_ref.delete()
    return {"success": True}


# Get user profile (all fields)
@router.get("/users/{user_id}/profile", dependencies=[Depends(require_owner_or_admin)])
def get_user_profile(user_id: str):
    user_ref = firestore_db.collection('users').document(user_id)
    doc = user_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    return user_profile(doc.to_dict(), user_id)

# Toggle 2FA
@router.post("/users/{user_id}/2fa", dependencies=[Depends(require_owner)])
def toggle_2fa(user_id: str, data: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    enabled = data.get("enabled")
    if not isinstance(enabled, bool):
        raise HTTPException(400, "Expected a boolean")
    user_ref.update({"twoFAEnabled": enabled})
    log_action(user_id, "2fa_enabled" if enabled else "2fa_disabled")
    return {"success": True, "twoFAEnabled": enabled}



class AdminUserCreate(BaseModel):
    email: EmailStr
    firstName: str
    lastName: str
    phone: str = ""
    password: str
    role: Literal["admin", "user", "driver"] = "user"


@router.post("/users", dependencies=[Depends(require_admin)], status_code=201)
def add_user(data: AdminUserCreate):
    validate_password(data.password)
    record = data.model_dump(exclude={"password"})
    record.update(email=data.email.casefold(), password=hash_password(data.password), isActive=True)
    ref = firestore_db.collection("users").document()

    @transactional
    def insert(transaction):
        user_service.require_available_email(transaction, data.email)
        transaction.create(ref, record)

    insert(firestore_db.transaction())
    return user_profile(record, ref.id)


@router.get("/users", dependencies=[Depends(require_admin)])
def get_users(skip: int = Query(0, ge=0), limit: int = Query(20, le=100)):
    from google.cloud import firestore
    users_ref = firestore_db.collection('users')
    # Only fetch required fields for low-bandwidth optimization
    fields = ["email", "first_name", "last_name", "firstName", "lastName", "role", "isActive", "blocked", "driverVerified"]
    query = users_ref.select(fields).order_by("email")
    docs = query.offset(skip).limit(limit).stream()
    users = []
    for doc in docs:
        data = doc.to_dict()
        item = user_profile(data, doc.id)
        item["blocked"] = bool(data.get("blocked")) or data.get("isActive") is False
        users.append(item)
    return users

@router.get("/users/{user_id}/settings", dependencies=[Depends(require_owner)])
def get_user_settings(user_id: str):
    user_ref = firestore_db.collection('users').document(user_id)
    doc = user_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    data = doc.to_dict()
    settings = data.get('settings', {})
    return settings

@router.post("/users/{user_id}/settings", dependencies=[Depends(require_owner)])
def save_user_settings(user_id: str, settings: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.update({"settings": settings})
    return {"success": True}

@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)])
def delete_user(user_id: str):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.delete()
    return

@router.patch("/users/{user_id}/block", dependencies=[Depends(require_admin)])
def block_user(user_id: str, block: bool = Query(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.update({"isActive": not block, "blocked": block})
    return {"success": True, "blocked": block}

@router.patch("/users/{user_id}/role", dependencies=[Depends(require_admin)])
def update_user_role(user_id: str, role: Literal["admin", "driver", "user", "officer"]):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.update({"role": role})
    return {"success": True, "role": role}

@router.patch("/users/{user_id}/verify-driver", dependencies=[Depends(require_admin)])
def verify_driver(user_id: str, verified: bool):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.update({"driverVerified": verified})
    return {"success": True, "driverVerified": verified}

# Add/Update profile photo URL
@router.patch("/users/{user_id}/profile-photo", dependencies=[Depends(require_owner)])
def update_profile_photo(user_id: str, data: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    photo_url = data.get("photoUrl")
    if not isinstance(photo_url, str) or len(photo_url) > 400000 or not photo_url.startswith(("https://", "data:image/jpeg;base64,")):
        raise HTTPException(status_code=400, detail="Missing photoUrl")
    user_ref.update({"photoUrl": photo_url})
    return {"success": True, "photoUrl": photo_url}

# Add/Update phone number (no verification yet)
@router.patch("/users/{user_id}/phone", dependencies=[Depends(require_owner)])
def update_phone(user_id: str, data: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    phone = data.get("phone")
    if not phone:
        raise HTTPException(status_code=400, detail="Missing phone")
    user_ref.update({"phone": phone})
    return {"success": True, "phone": phone}

# Update address and other details
@router.patch("/users/{user_id}/details", dependencies=[Depends(require_owner)])
def update_details(user_id: str, details: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    allowed = {k: v for k, v in details.items() if k in ["address", "dob", "gender", "city", "state", "zip"]}
    user_ref.update(allowed)
    return {"success": True}

# Notification preferences (update in settings)
@router.patch("/users/{user_id}/notification-preferences", dependencies=[Depends(require_owner)])
def update_notification_preferences(user_id: str, prefs: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    user_ref.update({"settings.notifications": prefs})
    return {"success": True}

@router.get("/users/{user_id}/activity-log", dependencies=[Depends(require_owner)])
def get_activity_log(user_id: str):
    docs = firestore_db.collection("audit_logs").where("user_id", "==", user_id).stream()
    events = [{"type": data.get("action"), "timestamp": data.get("timestamp", "")}
              for data in (doc.to_dict() for doc in docs)]
    return sorted(events, key=lambda event: event["timestamp"], reverse=True)[:50]


@router.post("/users/{user_id}/delete-account", dependencies=[Depends(require_owner)])
def delete_account(user_id: str, data: dict = Body(...)):
    user_ref = firestore_db.collection('users').document(user_id)
    if not user_ref.get().exists:
        raise HTTPException(status_code=404, detail="User not found")
    email_otp = data.get("emailOtp")
    password = data.get('currentPassword')
    if not isinstance(email_otp, str) or not isinstance(password, str) or not verify_user_password(user_id, password):
        raise HTTPException(400, "Current password and email code required")
    if not transactional(confirm_account_code)(
        firestore_db.transaction(), user_ref, "delete_account", user_ref.get().to_dict()["email"], email_otp
    ):
        raise HTTPException(400, "Invalid or expired code")
    return {"success": True}


# Simple reward points endpoint
@router.get("/users/{user_id}/rewards", dependencies=[Depends(require_owner)])
def get_user_rewards(user_id: str):
    user_ref = firestore_db.collection('users').document(user_id)
    doc = user_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="User not found")
    data = doc.to_dict()
    points = data.get('points', 0)
    return {"points": points}
