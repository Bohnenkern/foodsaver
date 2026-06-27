"""
Auth dependency – FastAPI dependency for extracting and validating Bearer tokens.

Used in route handlers as:
    current_user: models.User = Depends(get_current_user)

This keeps auth logic out of individual route files.
"""

import logging
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db import models
from app.services.google_auth_service import decode_access_token
from app.services.user_service import get_user_by_user_id

logger = logging.getLogger(__name__)

# FastAPI security scheme – extracts "Authorization: Bearer <token>" header
_bearer_scheme = HTTPBearer(auto_error=True)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    """
    FastAPI dependency that validates the Bearer JWT and returns the current user.

    Raises HTTP 401 if the token is missing, invalid, or expired.
    Raises HTTP 404 if the user referenced in the token no longer exists in the DB.
    """
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_access_token(credentials.credentials)
    except ValueError as exc:
        logger.debug("Token validation failed: %s", exc)
        raise unauthorized from exc

    user = get_user_by_user_id(db, payload.user_id)
    if user is None:
        logger.warning("Token references non-existent user_id=%s", payload.user_id)
        raise unauthorized

    return user
