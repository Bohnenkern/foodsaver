"""
Barcode router – scan a product barcode, look it up on Open Food Facts,
and persist the result (with LLM fill-in for missing fields).

Endpoint: POST /api/barcode/scan
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db import models
from app.db.database import get_db
from app.db.schemas import ImageAnalysisResponse, ItemRead
from app.services import barcode_service
from app.services.llm import LLMError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/barcode", tags=["barcode"])


class BarcodeScanRequest(BaseModel):
    barcode: str = Field(..., min_length=4, max_length=64, description="EAN-13, UPC-A or similar barcode string")


@router.post(
    "/scan",
    response_model=ImageAnalysisResponse,
    status_code=status.HTTP_200_OK,
    summary="Look up a product by barcode via Open Food Facts + LLM fill-in",
)
async def scan_barcode(
    body: BarcodeScanRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> ImageAnalysisResponse:
    """
    Accepts a barcode string (EAN-13, UPC-A, etc.), queries Open Food Facts,
    fills in missing fields with the LLM, and persists the detected product
    for the authenticated user.

    Returns the same ImageAnalysisResponse format as the image-analysis endpoint
    so the frontend can reuse the same handler.
    """
    try:
        items = await barcode_service.analyse_barcode(
            db=db,
            user_id=current_user.user_id,
            barcode=body.barcode,
        )
    except LLMError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"LLM analysis failed: {exc}",
        ) from exc
    except Exception as exc:
        logger.exception("Barcode scan failed for barcode=%s", body.barcode)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Barcode scan encountered an unexpected error.",
        ) from exc

    return ImageAnalysisResponse(
        items=[ItemRead.model_validate(item) for item in items],
        message=f"Found product: {items[0].name if items else 'Unknown'}",
    )
