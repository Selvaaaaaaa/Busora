from app.firebase import firestore_db
from google.cloud.firestore_v1.base_document import DocumentSnapshot
from google.cloud.firestore_v1.base_query import FieldFilter
from google.api_core.exceptions import GoogleAPICallError, DeadlineExceeded, ServiceUnavailable
from typing import Optional
from app.utils.auth import verify_password, hash_password
import time

OTP_COLLECTION = 'otp_temp'


def increment_login_counter_and_points(user_id: str):
    """
    Increment the user's login counter and award points every 5 logins.
    Args:
        user_id (str): User's unique ID.
    Returns:
        int | None: New login count, or None if user not found.
    """
    user_ref = firestore_db.collection("users").document(user_id)
    doc = user_ref.get()
    if not doc.exists:
        return
    data = doc.to_dict()
    login_count = data.get("login_count", 0) + 1
    user_ref.update({"login_count": login_count})
    if login_count % 5 == 0:
        current_points = data.get("points", 0)
        user_ref.update({"points": current_points + 1})
    return login_count

def create_user(user_data: dict) -> str:
    """
    Create a new user in Firestore, hashing password if present.
    Args:
        user_data (dict): User fields (must include email, password, etc.)
    Returns:
        str: User ID of the created user.
    """
    user_id = user_data.get('id')
    if not user_id:
        import uuid
        user_id = f"user{uuid.uuid4().hex[:8]}"
    doc_ref = firestore_db.collection("users").document(user_id)
    user_data["id"] = user_id
    if 'password' in user_data:
        user_data['password'] = hash_password(user_data['password'])
    user_data.setdefault('firstName', '')
    user_data.setdefault('lastName', '')
    user_data.setdefault('phone', '')
    user_data.setdefault('isActive', True)
    doc_ref.set(user_data)
    return user_id

def get_user_by_email(email: str) -> Optional[dict]:
    """
    Retrieve a user by email address.
    Args:
        email (str): User's email address.
    Returns:
        dict | None: User dict if found, else None.
    """
    try:
        # Keep exact lookup for existing mixed-case records.
        for candidate in dict.fromkeys((email, email.casefold())):
            users = firestore_db.collection("users").where(
                filter=FieldFilter("email", "==", candidate)
            ).stream(timeout=8)
            for user in users:
                return user.to_dict() | {"id": user.id}
        return None
    except (DeadlineExceeded, ServiceUnavailable, GoogleAPICallError) as exc:
        raise RuntimeError("USER_LOOKUP_UNAVAILABLE") from exc

def require_available_email(transaction, email: str):
    from fastapi import HTTPException

    # Keep concurrent enrollment and email updates serialized on the same address.
    import hashlib
    lock = firestore_db.collection('email_versions').document(hashlib.sha256(email.casefold().encode()).hexdigest())
    lock.get(transaction=transaction)
    for candidate in {email, email.casefold()}:
        query = firestore_db.collection("users").where(filter=FieldFilter("email", "==", candidate))
        if any(query.limit(1).stream(transaction=transaction)):
            raise HTTPException(409, "Email already registered")
    transaction.set(lock, {"updated_at": int(time.time())})


def get_user_by_id(user_id: str) -> Optional[dict]:
    """
    Retrieve a user by their unique ID.
    Args:
        user_id (str): User's unique ID.
    Returns:
        dict | None: User dict if found, else None.
    """
    doc = firestore_db.collection("users").document(user_id).get()
    if doc.exists:
        return doc.to_dict() | {"id": doc.id}
    return None

def verify_user_password(user_id: str, password: str) -> bool:
    """
    Verify a user's password by user ID.
    Args:
        user_id (str): User's unique ID.
        password (str): Plaintext password to verify.
    Returns:
        bool: True if password matches, else False.
    """
    user = get_user_by_id(user_id)
    if user and 'password' in user:
        return verify_password(password, user['password'])
    return False

def set_user_password(user_id: str, password: str):
    """
    Set a new password for a user (hashed).
    Args:
        user_id (str): User's unique ID.
        password (str): New plaintext password.
    """
    from google.cloud.firestore import Increment
    from app.utils.password_policy import validate_password
    validate_password(password)
    firestore_db.collection("users").document(user_id).update({
        "password": hash_password(password), "session_version": Increment(1)
    })