"""
Products router – endpoints to list and delete user products.
All endpoints require a valid Bearer JWT (see app/api/dependencies.py).
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import ProductRead
from app.db import models
from app.api.dependencies import get_current_user
from app.services import product_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/products", tags=["products"])


@router.get(
    "",
    response_model=list[ProductRead],
    summary="List products for the authenticated user (sorted by expiry date, soonest first)",
)
def list_products(
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> list[ProductRead]:
    products = product_service.get_products_for_user(
        db, current_user.user_id, skip=skip, limit=limit
    )
    return [ProductRead.model_validate(p) for p in products]


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a product (scoped to the authenticated user)",
)
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> None:
    deleted = product_service.delete_product(
        db, product_id=product_id, user_id=current_user.user_id
    )
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product {product_id} not found.",
        )
