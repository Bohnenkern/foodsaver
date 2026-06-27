"""
Product service – business logic for food product management.

Responsibilities:
- Build and send the LLM prompt for image analysis.
- Parse LLM JSON output into ProductCreate schemas.
- Persist detected products to the database.
- Retrieve user-specific products sorted by expiry date.
"""

import json
import logging
from datetime import date
from sqlalchemy.orm import Session

from app.db import models
from app.db.schemas import DetectedProduct, ProductCreate, ProductRead
from app.services.llm import call_llm, encode_image_to_base64, LLMError

logger = logging.getLogger(__name__)

# ── Prompts ───────────────────────────────────────────────────────────────────

SYSTEM_PROMPT = (
    "You are an intelligent grocery assistant. The user provides an image of groceries, "
    "food products, OR a store receipt (Kassenzettel). Your job is to identify each product "
    "and estimate its expiry date based on the product type and common knowledge about shelf life."
)

ANALYSIS_PROMPT = """
Analyse the image. It can be a photo of physical food products OR a store receipt (Kassenzettel).
Identify all food products. If it is a receipt, extract the exact product names, prices, and weights/amounts printed on it.

For each product return:
- name: product name (string). Make receipt abbreviations readable if possible.
- category: food category, e.g. "Dairy", "Vegetables", "Meat", "Bakery", "Canned goods" (string or null)
- expected_expiration_date: ISO date string (YYYY-MM-DD) estimating when the product expires.
  Base your estimate on today's date ({today}) and typical shelf life for that product type.
  If a visible expiry date is shown on the packaging, use that.
- amount: estimated or read quantity (float). E.g., if a receipt says 500g, use 500.0.
- unit: unit of measurement, must be exactly "ml", "g", or "pcs" (string).
- estimated_calories: estimated total calories for the given amount (integer)
- price: realistic price in EUR (float or null). If it is a receipt, use the exact printed price!
- confidence_score: float 0.0–1.0 indicating how confident you are in the estimate.

Respond ONLY with valid JSON in this exact structure:
{{
  "products": [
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
) -> list[models.Product]:
    """
    Analyse an uploaded food image via LLM and persist detected products.

    Parameters
    ----------
    db            : Active database session.
    user_id       : ID of the user who uploaded the image.
    image_bytes   : Raw bytes of the uploaded image.
    image_media_type : MIME type (image/jpeg, image/png, …).
    image_path    : Optional storage path of the saved image file.

    Returns
    -------
    list[models.Product]
        Newly created product records, sorted by estimated_expiry_date ASC.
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

    detected_raw = raw.get("products", [])
    logger.info("LLM detected %d products", len(detected_raw))

    products: list[models.Product] = []
    for item in detected_raw:
        try:
            parsed = DetectedProduct.model_validate(item)
        except Exception as exc:
            logger.warning("Skipping malformed product entry %s: %s", item, exc)
            continue

        product = models.Product(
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
        db.add(product)
        products.append(product)

    db.commit()
    for p in products:
        db.refresh(p)

    logger.info("Persisted %d products for user_id=%s", len(products), user_id)
    return sorted(products, key=lambda p: (p.expected_expiration_date is None, p.expected_expiration_date))


# ── Retrieval ─────────────────────────────────────────────────────────────────


def get_products_for_user(
    db: Session,
    user_id: str,
    skip: int = 0,
    limit: int = 200,
) -> list[models.Product]:
    """
    Return all products for a given user, sorted by expiry date ascending
    (soonest expiring first, nulls last).
    """
    return (
        db.query(models.Product)
        .filter(models.Product.user_id == user_id)
        .order_by(
            models.Product.expected_expiration_date.is_(None),
            models.Product.expected_expiration_date.asc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )


def delete_product(db: Session, product_id: int, user_id: str) -> bool:
    """
    Delete a product by ID, scoped to the owning user.
    Returns True if deleted, False if not found.
    """
    product = (
        db.query(models.Product)
        .filter(
            models.Product.id == product_id,
            models.Product.user_id == user_id,
        )
        .first()
    )
    if product is None:
        return False
    db.delete(product)
    db.commit()
    return True
