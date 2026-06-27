"""
User service – business logic for user management.

Currently implements a simulated user system where any string can serve as
a user_id. This service is the only place that touches user data in the DB,
making it easy to swap in real authentication later.
"""

import logging
from sqlalchemy.orm import Session
from app.db import models
from app.db.schemas import UserCreate, UserRead

logger = logging.getLogger(__name__)


def get_user_by_user_id(db: Session, user_id: str) -> models.User | None:
    """Return the User record matching `user_id`, or None if not found."""
    return db.query(models.User).filter(models.User.user_id == user_id).first()


def upsert_user(db: Session, payload: UserCreate) -> models.User:
    """
    Create the user if they don't exist, or return the existing record.
    This is the 'login' mechanism for the simulated user management.
    """
    user = get_user_by_user_id(db, payload.user_id)
    if user is None:
        user = models.User(
            user_id=payload.user_id,
            display_name=payload.display_name or payload.user_id,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        logger.info("Created new user: %s", payload.user_id)
    else:
        logger.debug("Returning existing user: %s", payload.user_id)
    return user


def list_users(db: Session, skip: int = 0, limit: int = 100) -> list[models.User]:
    """Return a paginated list of all users (admin/debug use)."""
    return db.query(models.User).offset(skip).limit(limit).all()
