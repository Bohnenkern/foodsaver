"""
item service: business logic for food item management.

Responsibilities:
- Build and send the LLM prompt for image analysis.
- Parse LLM JSON output into DetectedItem schemas.
- Persist detected items to the database.
- Retrieve user-specific items sorted by expiry date.
"""

import json
import logging
from datetime import date
from sqlalchemy.orm import Session

from app.db import models
from app.db.schemas import DetectedItem
from app.services.llm import call_llm, encode_image_to_base64, LLMError

logger = logging.getLogger(__name__)

# Prompts

SYSTEM_PROMPT = (
    "You are a food expiry date estimator. The user provides an image of groceries "
    "or food items. Your job is to identify each item and estimate its expiry "
    "date based on the item type and common knowledge about shelf life."
)

ANALYSIS_PROMPT = """
Analyse the image and identify all food items visible.

For each item return:
- name: item name (string)
- category: food category, e.g. "Dairy", "Vegetables", "Meat", "Bakery", "Canned goods" (string or null)
- estimated_expiry_date: ISO date string (YYYY-MM-DD) estimating when the item expires.
  Base your estimate on today's date ({today}) and typical shelf life for that item type.
  If a visible expiry date is shown on the packaging, use that.
- confidence_score: float 0.0-1.0 indicating how confident you are in the estimate.

Respond ONLY with valid JSON in this exact structure:
{{
  "items": [
    {{
      "name": "...",
      "category": "...",
      "estimated_expiry_date": "YYYY-MM-DD",
      "confidence_score": 0.85
    }}
  ]
}}
""".strip()


# Analysis


async def analyse_image(
    db: Session,
    user_id: int,
    image_bytes: bytes,
    image_media_type: str = "image/jpeg",
) -> list[models.Item]:
    """
    Analyse an uploaded food image via LLM and persist detected items.

    Parameters
    ----------
    db            : Active database session.
    user_id       : ID of the user who uploaded the image.
    image_bytes   : Raw bytes of the uploaded image.
    image_media_type : MIME type (image/jpeg, image/png, etc.).
    image_path    : Optional storage path of the saved image file.

    Returns
    -------
    list[models.Item]
        Newly created item records, sorted by estimated_expiry_date ASC.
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
    for item in detected_raw:
        try:
            parsed = DetectedItem.model_validate(item)
        except Exception as exc:
            logger.warning("Skipping malformed item entry %s: %s", item, exc)
            continue

        item = models.Item(
            user_id=user_id,
            name=parsed.name,
            category=parsed.category,
            estimated_expiry_date=parsed.estimated_expiry_date,
            price=parsed.price,
            amount=parsed.amount,
            unit=parsed.unit,
            status=parsed.status,
            estimated_calories=parsed.estimated_calories,
        )
        db.add(item)
        items.append(item)

    db.commit()
    for p in items:
        db.refresh(p)

    logger.info("Persisted %d items for user_id=%s", len(items), user_id)
    return sorted(items, key=lambda p: (p.estimated_expiry_date is None, p.estimated_expiry_date))


# Retrieval


def get_items_for_user(
    db: Session,
    user_id: int,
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
            models.Item.estimated_expiry_date.is_(None),
            models.Item.estimated_expiry_date.asc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )


def delete_item(db: Session, item_id: int, user_id: int) -> bool:
    """
    Delete a item by ID, scoped to the owning user.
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
