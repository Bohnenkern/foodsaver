"""
Images router – handles food image upload and LLM analysis.
"""

import logging
import os
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.database import get_db
from app.db.schemas import ImageAnalysisResponse, ItemRead
from app.services import item_service, user_service
from app.services.llm import LLMError

logger = logging.getLogger(__name__)
settings = get_settings()
router = APIRouter(prefix="/images", tags=["images"])

# Directory inside the container where uploaded images are stored
UPLOAD_DIR = "/data/uploads"
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def _ensure_upload_dir() -> None:
    os.makedirs(UPLOAD_DIR, exist_ok=True)


def _save_image(image_bytes: bytes, content_type: str) -> str:
    """
    Persist uploaded image bytes to the upload directory.
    Returns the relative path (relative to UPLOAD_DIR).
    """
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
        "Accepts a multipart image file and a user_id. "
        "Sends the image to the configured OpenAI vision model, "
        "stores detected items in the database, and returns them "
        "sorted by estimated expiry date (soonest first)."
    ),
)
async def analyze_image(
    user_id: int = Form(..., description="The numeric user_id of the uploader"),
    file: UploadFile = File(..., description="JPEG, PNG or WebP image of food items"),
    db: Session = Depends(get_db),
) -> ImageAnalysisResponse:
    # ── Validate user ─────────────────────────────────────────────────────────
    user = user_service.get_user_by_user_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{user_id}' not found. Please login first.",
        )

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
            detail=f"File too large. Maximum size is {MAX_FILE_SIZE_BYTES // (1024*1024)} MB.",
        )

    # ── Save image ────────────────────────────────────────────────────────────
    try:
        image_path = _save_image(image_bytes, content_type)
    except OSError as exc:
        logger.error("Failed to save image: %s", exc)
        image_path = None  # Non-fatal – continue without storing the file

    # ── LLM Analysis ──────────────────────────────────────────────────────────
    try:
        items = await item_service.analyse_image(
            db=db,
            user_id=user_id,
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
        items=[
            ItemRead.model_validate(item).model_copy(update={"image_path": image_path})
            for item in items
        ],
        message=f"Detected {len(items)} item(s).",
    )
