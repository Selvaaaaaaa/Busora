from fastapi import Depends, HTTPException, Request
import time

from app.services.user_service import get_user_by_id
from app.utils.jwt_utils import verify_token
from app.utils.token_blacklist import blacklist


def current_user(request: Request) -> dict:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    claims = verify_token(token, "access") if scheme.lower() == "bearer" else None
    if not claims or not claims.get("sub"):
        raise HTTPException(401, "Authentication required")
    user = get_user_by_id(claims["sub"])
    if not user or user.get("isActive") is False or user.get("blocked"):
        raise HTTPException(401, "Account unavailable")
    if claims.get("session_version", 0) != user.get("session_version", 0):
        raise HTTPException(401, "Session expired")
    if user.get("twoFAEnabled") and claims.get("mfa") is not True:
        raise HTTPException(401, "Sign in with two-factor authentication")
    session_id = claims.get("driver_session")
    if session_id and (
        claims.get("driver_session_exp", 0) <= time.time() or blacklist.driver_revoked(session_id)
    ):
        raise HTTPException(401, "Session expired")
    return user


def require_admin(user: dict = Depends(current_user)) -> None:
    if user.get("role") != "admin":
        raise HTTPException(403, "Administrator required")


def check_owner(user: dict, user_id: str) -> None:
    if user["id"] != user_id:
        raise HTTPException(403, "Forbidden")


def require_owner(user_id: str, user: dict = Depends(current_user)) -> None:
    check_owner(user, user_id)


def require_owner_or_admin(user_id: str, user: dict = Depends(current_user)) -> None:
    if user.get("role") != "admin":
        check_owner(user, user_id)


def require_driver(user: dict = Depends(current_user)) -> dict:
    if user.get("role") != "driver":
        raise HTTPException(403, "Driver required")
    return user


def require_bus_assignment(bus_id: str, driver: dict) -> None:
    from app.firebase import firestore_db

    document = firestore_db.collection("buses").document(bus_id).get()
    if not document.exists:
        raise HTTPException(404, "Bus not found")
    bus = document.to_dict()
    if (bus.get("driverId") or bus.get("driver_id")) != driver["id"]:
        raise HTTPException(403, "You are not assigned to this bus")
