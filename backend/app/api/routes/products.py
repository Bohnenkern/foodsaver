"""
Products (Items) router – endpoints to list, create, update, delete,
consume and waste items.
All endpoints require a valid Bearer JWT. The current user is extracted
from the token so no user_id query param is needed (and to prevent
users from accessing other users' data).
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.schemas import (
    ItemRead, ItemCreateManual, ItemUpdate,
    ConsumePartialRequest, ConsumePartialResponse,
    SavingsSummaryResponse,
)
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


@router.get(
    "/savings-summary",
    response_model=SavingsSummaryResponse,
    summary="Get savings summary for the current user",
)
def get_savings_summary(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavingsSummaryResponse:
    data = item_service.get_savings_summary(db, current_user.user_id)
    return SavingsSummaryResponse(**data)


@router.post(
    "",
    response_model=ItemRead,
    status_code=status.HTTP_201_CREATED,
    summary="Manually create a new item",
)
def create_item(
    payload: ItemCreateManual,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRead:
    item = item_service.create_item(db, user_id=current_user.user_id, payload=payload)
    return ItemRead.model_validate(item)


@router.put(
    "/{item_id}",
    response_model=ItemRead,
    summary="Update an existing item",
)
def update_item(
    item_id: int,
    payload: ItemUpdate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ItemRead:
    item = item_service.update_item(db, item_id=item_id, user_id=current_user.user_id, payload=payload)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Item {item_id} not found.")
    return ItemRead.model_validate(item)


@router.post(
    "/{item_id}/consume",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Mark item as fully consumed (updates user stats, deletes item)",
)
def consume_item(
    item_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    item = db.query(models.Item).filter(
        models.Item.id == item_id, models.Item.user_id == current_user.user_id
    ).first()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Item {item_id} not found.")
    item_service.finalize_item(db, item, "consumed")


@router.post(
    "/{item_id}/waste",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Mark item as wasted (updates user stats, deletes item)",
)
def waste_item(
    item_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    item = db.query(models.Item).filter(
        models.Item.id == item_id, models.Item.user_id == current_user.user_id
    ).first()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Item {item_id} not found.")
    item_service.finalize_item(db, item, "wasted")


@router.post(
    "/{item_id}/consume-partial",
    response_model=ConsumePartialResponse,
    summary="Consume a partial amount; finalizes if nothing remains",
)
def consume_partial(
    item_id: int,
    payload: ConsumePartialRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConsumePartialResponse:
    updated = item_service.consume_partial(
        db, item_id=item_id, user_id=current_user.user_id, amount_consumed=payload.amount_consumed
    )
    if updated is None:
        return ConsumePartialResponse(finalized=True, item=None)
    return ConsumePartialResponse(finalized=False, item=ItemRead.model_validate(updated))


@router.delete(
    "/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an item (scoped to the authenticated user)",
)
def delete_item(
    item_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete an item by ID. Only the owning user can delete their own items."""
    deleted = item_service.delete_item(db, item_id=item_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {item_id} not found.",
        )