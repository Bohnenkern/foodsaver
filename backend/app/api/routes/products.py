"""
Products router – endpoints to list and delete user items.
All endpoints require a valid Bearer JWT (see app/api/dependencies.py).
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import ItemRead
from app.db import models
from app.services import item_service, user_service
from app.api.dependencies import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/items", tags=["items"])


@router.get(
    "",
    response_model=list[ItemRead],
    summary="List items for a user (sorted by expiry date, soonest first)",
)
def list_items(
    user_id: str = Query(..., description="The user_id (google_sub) to fetch items for"),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[ItemRead]:
    # Ensure the user exists
    user = user_service.get_user_by_user_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{user_id}' not found.",
        )
    items = item_service.get_items_for_user(db, user_id, skip=skip, limit=limit)
    return [ItemRead.model_validate(p) for p in items]


@router.delete(
    "/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a item (scoped to the authenticated user)",
)
def delete_item(
    item_id: int,
    user_id: str = Query(..., description="The owner's user_id (google_sub)"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> None:
    deleted = item_service.delete_item(db, item_id=item_id, user_id=user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {item_id} not found for user '{user_id}'.",
        )
