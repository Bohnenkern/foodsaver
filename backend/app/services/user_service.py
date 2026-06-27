"""
User service – business logic for user management.

After Google SSO integration, the primary entry point is upsert_by_google_sub().
The older upsert_user() is retained for internal/admin use.
"""

import base64
import hashlib
import hmac
import logging
from datetime import datetime
import secrets
from sqlalchemy.orm import Session

from app.db import models
from app.db.schemas import UserCreate

logger = logging.getLogger(__name__)

PASSWORD_HASH_ALGORITHM = "pbkdf2_sha256"
PASSWORD_HASH_ITERATIONS = 260_000
SALT_BYTES = 16


def hash_password(password: str) -> str:
    """Hash a plaintext password for storage."""
    salt = secrets.token_bytes(SALT_BYTES)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PASSWORD_HASH_ITERATIONS,
    )
    salt_b64 = base64.urlsafe_b64encode(salt).decode("ascii")
    digest_b64 = base64.urlsafe_b64encode(digest).decode("ascii")
    return f"{PASSWORD_HASH_ALGORITHM}${PASSWORD_HASH_ITERATIONS}${salt_b64}${digest_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Return True when a plaintext password matches a stored password hash."""
    try:
        algorithm, iterations_text, salt_b64, digest_b64 = stored_hash.split("$", 3)
        if algorithm != PASSWORD_HASH_ALGORITHM:
            return False
        iterations = int(iterations_text)
        salt = base64.urlsafe_b64decode(salt_b64.encode("ascii"))
        expected_digest = base64.urlsafe_b64decode(digest_b64.encode("ascii"))
    except (ValueError, TypeError):
        return False

    actual_digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        iterations,
    )
    return hmac.compare_digest(actual_digest, expected_digest)


def get_user_by_user_id(db: Session, user_id: int) -> models.User | None:
    """Return the User record matching `user_id`, or None if not found."""
    return db.query(models.User).filter(models.User.user_id == user_id).first()

def get_user_by_google_sub(db: Session, google_sub: str) -> models.User | None:
    """Return the User matching Google's stable `sub` identifier."""
    return db.query(models.User).filter(models.User.google_sub == google_sub).first()
def upsert_by_google_sub(
    db: Session,
    google_sub: str,
    email: str,
    display_name: str | None = None,
    avatar_url: str | None = None,
) -> models.User:
    """
    Create or update a user based on their Google `sub` identifier.

    - On first login: creates a new user record.
    - On subsequent logins: refreshes display_name, avatar_url, last_login_at.
      Email and google_sub are never changed (Google guarantees sub stability).

    Parameters
    ----------
    db           : Active database session.
    google_sub   : Google's stable user identifier (never changes).
    email        : User's Google email address.
    display_name : Full name from Google profile.
    avatar_url   : Google profile picture URL.

    Returns
    -------
    models.User
        The created or updated user record.
    """
    user = get_user_by_google_sub(db, google_sub)

    if user is None:
        # First login – create the user
        user = models.User(
            google_sub=google_sub,
            user_id=google_sub,   # user_id = google_sub for FK compatibility
            email=email,
            display_name=display_name,
            avatar_url=avatar_url,
        )
        db.add(user)
        logger.info("New user registered via Google SSO: email=%s", email)
    else:
        # Subsequent login – refresh profile info
        user.display_name = display_name or user.display_name
        user.avatar_url = avatar_url or user.avatar_url
        user.last_login_at = datetime.utcnow()
        logger.debug("Existing user logged in: email=%s", email)

    db.commit()
    db.refresh(user)
def create_user(db: Session, payload: UserCreate) -> models.User:
    """Create a new user. user_id is assigned by the database."""
    user = models.User(
        display_name=payload.display_name,
        email=payload.email or "",
        password_hash=hash_password(payload.password) if payload.password else "",
        google_sub=payload.google_sub,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    logger.info("Created new user: %s", user.user_id)
    return user


def upsert_user(db: Session, payload: UserCreate) -> models.User:
    """
    Backward-compatible entry point for the login route.
    With auto-increment user_id, creation no longer accepts a caller-provided ID.
    """
    return create_user(db, payload)


def list_users(db: Session, skip: int = 0, limit: int = 100) -> list[models.User]:
    """Return a paginated list of all users."""
    return db.query(models.User).offset(skip).limit(limit).all()