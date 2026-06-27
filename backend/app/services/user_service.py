"""
User service: business logic for user management.
"""

import logging
from sqlalchemy.orm import Session
from app.db import models
from app.db.schemas import UserCreate

logger = logging.getLogger(__name__)


def get_user_by_user_id(db: Session, user_id: int) -> models.User | None:
    """Return the User record matching `user_id`, or None if not found."""
    return db.query(models.User).filter(models.User.user_id == user_id).first()


def create_user(db: Session, payload: UserCreate) -> models.User:
    """Create a new user. user_id is assigned by the database."""
    user = models.User(
        display_name=payload.display_name,
        email=payload.email or "",
        password=payload.password or "",
        google_id=payload.google_id,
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