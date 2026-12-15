import os
from datetime import datetime, timedelta, timezone
import jwt
from dotenv import load_dotenv

if os.getenv("ENV") != "staging":
    load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '../../.env'))

SECRET_KEY = os.getenv("SECRET_KEY") or os.getenv("JWT_SECRET")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 15))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", 7))

if not SECRET_KEY:
    raise RuntimeError("Missing JWT secret: set SECRET_KEY or JWT_SECRET in .env")


def create_access_token(data: dict, expires_delta: timedelta = None):
    """
    Create a JWT access token.
    Args:
        data (dict): Claims to encode in the token.
        expires_delta (timedelta, optional): Expiry duration. Defaults to ACCESS_TOKEN_EXPIRE_MINUTES.
    Returns:
        str: Encoded JWT access token.
    """
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "token_use": "access"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(data: dict):
    """
    Create a JWT refresh token.
    Args:
        data (dict): Claims to encode in the token.
    Returns:
        str: Encoded JWT refresh token.
    """
    expire = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode = data.copy()
    to_encode.update({"exp": expire, "token_use": "refresh"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str, purpose: str):
    """
    Verify and decode a JWT token.
    Args:
        token (str): JWT token to verify.
    Returns:
        dict | None: Decoded payload if valid, else None.
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM], options={"require": ["exp", "sub"]})
        return payload if payload.get("token_use") == purpose else None
    except jwt.InvalidTokenError:
        return None
