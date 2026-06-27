"""
Google Auth Service + JWT utilities.

This is the single place that deals with:
1. Verifying Google ID tokens (via google-auth library + Google's public keys)
2. Creating and decoding our own short-lived JWTs for session management

Why two-token design?
- Google ID token is verified once here; subsequent requests use our JWT.
- Our JWT carries only what we need (user_id, email) – no Google round-trip.
- Easy to swap Google for another provider: only this file changes.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from jose import JWTError, jwt

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


# ── Data classes ──────────────────────────────────────────────────────────────


@dataclass(frozen=True)
class GoogleTokenPayload:
    """Parsed, verified claims from a Google ID token."""
    sub: str          # Google's stable user identifier
    email: str
    name: str | None
    picture: str | None
    email_verified: bool


@dataclass(frozen=True)
class JWTPayload:
    """Claims we embed in our own JWTs."""
    user_id: int      # internal database user_id
    email: str


# ── Google ID Token verification ──────────────────────────────────────────────


def verify_google_token(credential: str) -> GoogleTokenPayload:
    """
    Verify a Google ID token received from the frontend.

    Uses Google's public keys to check the signature, expiry, and audience.
    Raises ValueError on any verification failure.

    Parameters
    ----------
    credential : str
        The raw Google ID token JWT string.

    Returns
    -------
    GoogleTokenPayload
        Verified claims from the token.

    Raises
    ------
    ValueError
        If the token is invalid, expired, or from the wrong client.
    """
    if not settings.GOOGLE_CLIENT_ID:
        raise ValueError(
            "GOOGLE_CLIENT_ID is not configured. "
            "Add it to your .env file to enable Google SSO."
        )

    try:
        id_info = google_id_token.verify_oauth2_token(
            id_token=credential,
            request=google_requests.Request(),
            audience=settings.GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=10,  # tolerate minor clock drift
        )
    except Exception as exc:
        logger.warning("Google token verification failed: %s", exc)
        raise ValueError(f"Invalid Google token: {exc}") from exc

    if not id_info.get("email_verified", False):
        raise ValueError("Google account email is not verified.")

    return GoogleTokenPayload(
        sub=id_info["sub"],
        email=id_info["email"],
        name=id_info.get("name"),
        picture=id_info.get("picture"),
        email_verified=id_info["email_verified"],
    )


# ── JWT creation & decoding ───────────────────────────────────────────────────


def create_access_token(user_id: int, email: str) -> tuple[str, int]:
    """
    Create a signed JWT for the given user.

    Returns
    -------
    (token: str, expires_in: int)
        The encoded JWT and its lifetime in seconds.
    """
    expire_minutes = settings.JWT_EXPIRE_MINUTES
    expire_at = datetime.now(tz=timezone.utc) + timedelta(minutes=expire_minutes)

    payload = {
        "sub": str(user_id),
        "email": email,
        "exp": expire_at,
        "iat": datetime.now(tz=timezone.utc),
        "type": "access",
    }

    token = jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    return token, expire_minutes * 60


def decode_access_token(token: str) -> JWTPayload:
    """
    Decode and validate one of our own JWTs.

    Raises
    ------
    ValueError
        If the token is invalid, expired, or malformed.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except JWTError as exc:
        raise ValueError(f"Invalid or expired token: {exc}") from exc

    user_id_text: str | None = payload.get("sub")
    email: str | None = payload.get("email")

    if not user_id_text or not email:
        raise ValueError("Token payload is missing required fields.")

    try:
        user_id = int(user_id_text)
    except ValueError as exc:
        raise ValueError("Token subject is not a valid user_id.") from exc

    return JWTPayload(user_id=user_id, email=email)
