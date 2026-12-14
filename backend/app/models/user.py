from typing import Optional
from pydantic import BaseModel, EmailStr

class User(BaseModel):
    id: Optional[str] = None
    email: EmailStr
    firstName: str
    lastName: str
    password: str
    role: str = "user"
    phone: Optional[str] = None
    isActive: bool = True


# Explicit response fields shared by session and profile endpoints.
PROFILE_FIELDS = frozenset({
    "id", "email", "firstName", "lastName", "role", "avatar", "phone", "address",
    "dob", "gender", "city", "state", "zip", "photoUrl", "preferences", "settings",
    "createdAt", "lastLogin", "isActive", "driverVerified", "twoFAEnabled",
    "blocked", "language", "online", "points", "level", "login_count",
})


def user_profile(document: dict, user_id: str) -> dict:
    profile = {key: value for key, value in document.items() if key in PROFILE_FIELDS}
    profile["id"] = user_id
    for legacy, current in (("first_name", "firstName"), ("last_name", "lastName")):
        if current not in profile and legacy in document:
            profile[current] = document[legacy]
    return profile
