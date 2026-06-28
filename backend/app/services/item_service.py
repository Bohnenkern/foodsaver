"""
Item service: business logic for food item management.

Responsibilities:
- Build and send the LLM prompt for image analysis (supports food photos AND store receipts).
- Parse LLM JSON output into DetectedItem schemas.
- Persist detected items to the database.
- Retrieve user-specific items sorted by expiry date.
"""

import logging
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session

from app.db import models
from app.db.schemas import DetectedItem, ItemCreateManual, ItemUpdate
from app.services.llm import call_llm, encode_image_to_base64, LLMError

logger = logging.getLogger(__name__)

# ── Prompts ───────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = (
    "You are an intelligent grocery assistant. The user provides an image of groceries, "
    "food items, OR a store receipt (Kassenzettel). Your job is to identify each product "
    "and estimate its expiry date based on the product type and common knowledge about shelf life."
)

ANALYSIS_PROMPT = """
Analyse the image. It can be a photo of physical food products OR a store receipt (Kassenzettel).
Identify all food items. If it is a receipt, extract the exact product names, prices, and weights/amounts printed on it.

For each item return:
- name: item name (string). Make receipt abbreviations readable if possible.
- category: food category, e.g. "Milchprodukte", "Gemüse", "Fleisch", "Backwaren", "Konserven" (string or null)
- expected_expiration_date: ISO date string (YYYY-MM-DD) estimating when the item expires.
  Base your estimate on today's date ({today}) and typical shelf life for that item type.
  If a visible expiry date is shown on the packaging, use that.
- amount: estimated or read quantity (float). E.g. 500 for 500g.
- unit: must be exactly "ml", "g", or "pcs". Use "pcs" for piece/count, "ml" for liquids, "g" for solids.
- estimated_calories: estimated total calories for the given amount (integer).
- price: realistic price in EUR (float or null). If it is a receipt, use the exact printed price!
- confidence_score: float 0.0–1.0 indicating how confident you are in the estimate.

Respond ONLY with valid JSON and in German language in this exact structure:
{{
  "items": [
    {{
      "name": "...",
      "category": "...",
      "expected_expiration_date": "YYYY-MM-DD",
      "amount": 500.0,
      "unit": "g",
      "estimated_calories": 250,
      "price": 1.99,
      "confidence_score": 0.85
    }}
  ]
}}
""".strip()


# ── Analysis ──────────────────────────────────────────────────────────────────


async def analyse_image(
    db: Session,
    user_id: str,
    image_bytes: bytes,
    image_media_type: str = "image/jpeg",
    image_path: str | None = None,
) -> list[models.Item]:
    """
    Analyse an uploaded food image via LLM and persist detected items.

    Parameters
    ----------
    db               : Active database session.
    user_id          : ID of the user who uploaded the image (= google_sub string).
    image_bytes      : Raw bytes of the uploaded image.
    image_media_type : MIME type (image/jpeg, image/png, …).
    image_path       : Optional storage path of the saved image file.

    Returns
    -------
    list[models.Item]
        Newly created item records, sorted by expected_expiration_date ASC.
    """
    today = date.today().isoformat()
    prompt = ANALYSIS_PROMPT.format(today=today)
    image_b64 = encode_image_to_base64(image_bytes)

    logger.info("Starting image analysis for user_id=%s", user_id)

    try:
        raw: dict = await call_llm(  # type: ignore[assignment]
            prompt=prompt,
            system_prompt=SYSTEM_PROMPT,
            image_base64=image_b64,
            image_media_type=image_media_type,
            response_format={"type": "json_object"},
        )
    except LLMError as exc:
        logger.error("LLM analysis failed: %s", exc)
        raise

    detected_raw = raw.get("items", [])
    logger.info("LLM detected %d items", len(detected_raw))

    items: list[models.Item] = []
    for entry in detected_raw:
        try:
            parsed = DetectedItem.model_validate(entry)
        except Exception as exc:
            logger.warning("Skipping malformed item entry %s: %s", entry, exc)
            continue

        item = models.Item(
            user_id=user_id,
            name=parsed.name,
            category=parsed.category,
            expected_expiration_date=parsed.expected_expiration_date,
            amount=parsed.amount,
            unit=parsed.unit,
            status=parsed.status,
            estimated_calories=parsed.estimated_calories,
            price=parsed.price,
            confidence_score=parsed.confidence_score,
            image_path=image_path,
        )
        db.add(item)
        items.append(item)

    db.commit()
    for item in items:
        db.refresh(item)

    logger.info("Persisted %d items for user_id=%s", len(items), user_id)
    return sorted(items, key=lambda p: (p.expected_expiration_date is None, p.expected_expiration_date))


# ── Retrieval ─────────────────────────────────────────────────────────────────


def get_items_for_user(
    db: Session,
    user_id: str,
    skip: int = 0,
    limit: int = 200,
) -> list[models.Item]:
    """
    Return all items for a given user, sorted by expiry date ascending
    (soonest expiring first, nulls last).
    """
    return (
        db.query(models.Item)
        .filter(models.Item.user_id == user_id)
        .order_by(
            models.Item.expected_expiration_date.is_(None),
            models.Item.expected_expiration_date.asc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )


def delete_item(db: Session, item_id: int, user_id: str) -> bool:
    """
    Delete an item by ID, scoped to the owning user.
    Returns True if deleted, False if not found.
    """
    item = (
        db.query(models.Item)
        .filter(
            models.Item.id == item_id,
            models.Item.user_id == user_id,
        )
        .first()
    )
    if item is None:
        return False
    db.delete(item)
    db.commit()
    return True


# ── Create / Update ───────────────────────────────────────────────────────────


def create_item(db: Session, user_id: str, payload: ItemCreateManual) -> models.Item:
    item = models.Item(
        user_id=user_id,
        name=payload.name,
        category=payload.category,
        expected_expiration_date=payload.expected_expiration_date,
        amount=payload.amount,
        unit=payload.unit,
        estimated_calories=payload.estimated_calories,
        price=payload.price,
        status="new",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_item(db: Session, item_id: int, user_id: str, payload: ItemUpdate) -> models.Item | None:
    item = (
        db.query(models.Item)
        .filter(models.Item.id == item_id, models.Item.user_id == user_id)
        .first()
    )
    if item is None:
        return None
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item


# ── Consume / Waste ───────────────────────────────────────────────────────────


def finalize_item(db: Session, item: models.Item, status: str) -> None:
    """Update user stats based on status ('consumed' or 'wasted'), then delete the item."""
    user = db.query(models.User).filter(models.User.user_id == item.user_id).first()
    if user is None:
        db.delete(item)
        db.commit()
        return

    is_near_expiry = False
    if item.expected_expiration_date:
        days_left = (item.expected_expiration_date - date.today()).days
        is_near_expiry = days_left < 7

    if status == "consumed":
        user.total_saved_eur = (user.total_saved_eur or 0.0) + (item.price or 0.0)
        if is_near_expiry:
            user.items_rescued = (user.items_rescued or 0) + 1
    else:  # wasted
        user.total_wasted_eur = (user.total_wasted_eur or 0.0) + (item.price or 0.0)
        user.items_wasted = (user.items_wasted or 0) + 1
        user.last_waste_at = datetime.now(timezone.utc)

    db.delete(item)
    db.commit()


def consume_partial(db: Session, item_id: int, user_id: str, amount_consumed: float) -> models.Item | None:
    """
    Reduce item.amount by amount_consumed.
    If the remaining amount <= 0, finalize as consumed and return None.
    Otherwise commit the updated amount and return the item.
    """
    item = (
        db.query(models.Item)
        .filter(models.Item.id == item_id, models.Item.user_id == user_id)
        .first()
    )
    if item is None:
        return None
    item.amount = (item.amount or 0.0) - amount_consumed
    if item.amount <= 0:
        finalize_item(db, item, "consumed")
        return None
    db.commit()
    db.refresh(item)
    return item


# ── Savings summary ───────────────────────────────────────────────────────────


def get_savings_summary(db: Session, user_id: str) -> dict:
    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    if user is None:
        return {"total_saved_eur": 0.0, "total_wasted_eur": 0.0, "items_rescued": 0, "items_wasted": 0, "streak_days": 0}

    now = datetime.now(timezone.utc)
    if user.last_waste_at is None:
        ref = user.created_at.replace(tzinfo=timezone.utc)
        streak_days = int((now - ref).days)
    else:
        ref = user.last_waste_at.replace(tzinfo=timezone.utc)
        streak_days = int((now - ref).days)

    return {
        "total_saved_eur": user.total_saved_eur or 0.0,
        "total_wasted_eur": user.total_wasted_eur or 0.0,
        "items_rescued": user.items_rescued or 0,
        "items_wasted": user.items_wasted or 0,
        "streak_days": streak_days,
    }
