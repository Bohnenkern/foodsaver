"""
Auth router – Google SSO login endpoint.

POST /api/auth/google
  Receives the Google ID token from the frontend,
  verifies it, upserts the user in the database,
  and returns our own JWT for subsequent API calls.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import GoogleAuthRequest, TokenResponse, UserRead
from app.services.google_auth_service import verify_google_token, create_access_token
from app.services.user_service import upsert_by_google_sub

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/google",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Authenticate with Google ID token",
    description=(
        "Receives the Google credential (ID token) from the frontend, "
        "verifies it against Google's public keys, creates or updates the user "
        "in the database, and returns a signed JWT for subsequent API calls."
    ),
)
def google_login(
    payload: GoogleAuthRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    # ── Verify Google token ───────────────────────────────────────────────────
    try:
        google_payload = verify_google_token(payload.credential)
    except ValueError as exc:
        logger.warning("Google auth rejected: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        )

    # ── Upsert user in DB ─────────────────────────────────────────────────────
    user = upsert_by_google_sub(
        db=db,
        google_sub=google_payload.sub,
        email=google_payload.email,
        display_name=google_payload.name,
        avatar_url=google_payload.picture,
    )

    # ── Issue our own JWT ─────────────────────────────────────────────────────
    access_token, expires_in = create_access_token(
        user_id=user.user_id,
        email=user.email,
    )

    logger.info("Successful Google login: email=%s", user.email)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=expires_in,
        user=UserRead.model_validate(user),
    )
