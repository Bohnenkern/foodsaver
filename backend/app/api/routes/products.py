"""
Products router – endpoints to list and delete user products.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import ProductRead
from app.services import product_service, user_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/products", tags=["products"])


@router.get(
    "",
    response_model=list[ProductRead],
    summary="List products for a user (sorted by expiry date, soonest first)",
)
def list_products(
    user_id: int = Query(..., description="The numeric user_id to fetch products for"),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[ProductRead]:
    # Ensure the user exists
    user = user_service.get_user_by_user_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{user_id}' not found.",
        )
    products = product_service.get_products_for_user(db, user_id, skip=skip, limit=limit)
    return [ProductRead.model_validate(p) for p in products]


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a product (scoped to the owning user)",
)
def delete_product(
    product_id: int,
    user_id: int = Query(..., description="The owner's user_id"),
    db: Session = Depends(get_db),
) -> None:
    deleted = product_service.delete_product(db, product_id=product_id, user_id=user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product {product_id} not found for user '{user_id}'.",
        )
