"""
Products (Items) router – endpoints to list and delete user items.
All endpoints require a valid Bearer JWT. The current user is extracted
from the token so no user_id query param is needed (and to prevent
users from accessing other users' data).
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import ItemRead
from app.db import models
from app.services import item_service
from app.api.dependencies import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/items", tags=["items"])


@router.get(
    "",
    response_model=list[ItemRead],
    summary="List items for the authenticated user (sorted by expiry date, soonest first)",
)
def list_items(
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> list[ItemRead]:
    """Return all items belonging to the currently authenticated user."""
    items = item_service.get_items_for_user(db, current_user.user_id, skip=skip, limit=limit)
    return [ItemRead.model_validate(p) for p in items]


@router.delete(
    "/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an item (scoped to the authenticated user)",
)
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> None:
    """Delete an item by ID. Only the owning user can delete their own items."""
    deleted = item_service.delete_item(db, item_id=item_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {item_id} not found.",
        )
