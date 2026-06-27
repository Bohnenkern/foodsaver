"""
User service – business logic for user management.

After Google SSO integration, the primary entry point is upsert_by_google_sub().
The older upsert_user() is retained for internal/admin use.
"""

import logging
from datetime import datetime
from sqlalchemy.orm import Session
from app.db import models
from app.db.schemas import UserRead

logger = logging.getLogger(__name__)


def get_user_by_user_id(db: Session, user_id: str) -> models.User | None:
    """Return the User matching `user_id`, or None if not found."""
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
    return user


def list_users(db: Session, skip: int = 0, limit: int = 100) -> list[models.User]:
    """Return a paginated list of all users (admin/debug use)."""
    return db.query(models.User).offset(skip).limit(limit).all()
