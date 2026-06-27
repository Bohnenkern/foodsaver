"""
Images router – handles food image upload and LLM analysis.
All endpoints require a valid Bearer JWT (see app/api/dependencies.py).
"""

import logging
import os
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import ImageAnalysisResponse, ProductRead
from app.db import models
from app.api.dependencies import get_current_user
from app.services import product_service
from app.services.llm import LLMError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/images", tags=["images"])

UPLOAD_DIR = "/data/uploads"
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def _ensure_upload_dir() -> None:
    os.makedirs(UPLOAD_DIR, exist_ok=True)


def _save_image(image_bytes: bytes, content_type: str) -> str:
    """Persist uploaded image bytes; returns the file path."""
    _ensure_upload_dir()
    ext = content_type.split("/")[-1]
    filename = f"{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(image_bytes)
    return filepath


@router.post(
    "/analyze",
    response_model=ImageAnalysisResponse,
    status_code=status.HTTP_200_OK,
    summary="Upload a food image and analyse it with LLM",
    description=(
        "Requires a valid Bearer token. "
        "Accepts a multipart image file, sends it to the OpenAI vision model, "
        "stores detected products in the database, and returns them "
        "sorted by estimated expiry date (soonest first)."
    ),
)
async def analyze_image(
    file: UploadFile = File(..., description="JPEG, PNG or WebP image of food items"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> ImageAnalysisResponse:
    # ── Validate file type ────────────────────────────────────────────────────
    content_type = file.content_type or "application/octet-stream"
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{content_type}'. Allowed: {ALLOWED_CONTENT_TYPES}",
        )

    # ── Read & validate file size ─────────────────────────────────────────────
    image_bytes = await file.read()
    if len(image_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Maximum size is {MAX_FILE_SIZE_BYTES // (1024 * 1024)} MB.",
        )

    # ── Save image ────────────────────────────────────────────────────────────
    try:
        image_path = _save_image(image_bytes, content_type)
    except OSError as exc:
        logger.error("Failed to save image: %s", exc)
        image_path = None  # Non-fatal – continue without storing

    # ── LLM Analysis ──────────────────────────────────────────────────────────
    try:
        products = await product_service.analyse_image(
            db=db,
            user_id=current_user.user_id,
            image_bytes=image_bytes,
            image_media_type=content_type,
            image_path=image_path,
        )
    except LLMError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"LLM analysis failed: {exc}",
        )

    return ImageAnalysisResponse(
        products=[ProductRead.model_validate(p) for p in products],
        message=f"Detected {len(products)} product(s).",
    )
