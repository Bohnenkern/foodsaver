"""
Barcode service – fetches product data from Open Food Facts and fills
missing fields using the LLM.

Flow:
1. Query Open Food Facts v2 API with the scanned barcode.
2. Extract available fields (name, weight, calories).
3. Ask LLM to fill the remaining required fields (price, expiry date,
   category, any missing nutrition) based on the product name.
4. Persist the resulting Item and return it.
"""

import logging
import re
from datetime import date
from typing import Literal

import httpx
from sqlalchemy.orm import Session

from app.db import models
from app.db.schemas import DetectedItem
from app.services.llm import call_llm, LLMError

logger = logging.getLogger(__name__)

# ── Open Food Facts ───────────────────────────────────────────────────────────

OFF_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product/{barcode}.json"
OFF_FIELDS = (
    "product_name,product_name_de,product_name_en,"
    "quantity,product_quantity,product_quantity_unit,"
    "nutriments,categories_hierarchy"
)
_HTTP_TIMEOUT = 8.0  # seconds


async def _fetch_off_product(barcode: str) -> dict | None:
    """
    Query Open Food Facts for a barcode.
    Returns the raw product dict, or None if not found / request failed.
    """
    url = OFF_PRODUCT_URL.format(barcode=barcode)
    try:
        async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
            resp = await client.get(url, params={"fields": OFF_FIELDS})
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.warning("Open Food Facts request failed for barcode=%s: %s", barcode, exc)
        return None

    if data.get("status") != 1:
        logger.info("Barcode %s not found in Open Food Facts", barcode)
        return None

    return data.get("product", {})


def _parse_off_product(product: dict) -> dict:
    """
    Extract the fields we care about from the raw Open Food Facts product dict.
    Returns a partial dict with only the fields that were actually available.
    """
    partial: dict = {}

    # ── Name ─────────────────────────────────────────────────────────────────
    for key in ("product_name_de", "product_name", "product_name_en"):
        name = (product.get(key) or "").strip()
        if name:
            partial["name"] = name
            break

    # ── Amount & unit ─────────────────────────────────────────────────────────
    raw_qty = product.get("product_quantity")
    raw_unit = (product.get("product_quantity_unit") or "").lower().strip()

    if raw_qty:
        try:
            partial["amount"] = float(raw_qty)
        except (ValueError, TypeError):
            pass

    # Normalise unit to our enum (ml | g | pcs)
    if raw_unit in ("g", "ml"):
        partial["unit"] = raw_unit
    elif raw_unit in ("kg",):
        partial["unit"] = "g"
        if "amount" in partial:
            partial["amount"] = partial["amount"] * 1000
    elif raw_unit in ("l", "lt", "litre", "liter"):
        partial["unit"] = "ml"
        if "amount" in partial:
            partial["amount"] = partial["amount"] * 1000
    elif raw_unit in ("cl",):
        partial["unit"] = "ml"
        if "amount" in partial:
            partial["amount"] = partial["amount"] * 10

    # Try to extract amount/unit from the quantity string if not yet set
    if "amount" not in partial or "unit" not in partial:
        qty_str = (product.get("quantity") or "").strip()
        m = re.search(r"([\d.,]+)\s*(g|kg|ml|l|cl)\b", qty_str, re.IGNORECASE)
        if m:
            try:
                raw_val = float(m.group(1).replace(",", "."))
                raw_u = m.group(2).lower()
                multipliers = {"g": 1, "kg": 1000, "ml": 1, "l": 1000, "cl": 10}
                final_units = {"g": "g", "kg": "g", "ml": "ml", "l": "ml", "cl": "ml"}
                partial["amount"] = raw_val * multipliers[raw_u]
                partial["unit"] = final_units[raw_u]
            except (ValueError, TypeError):
                pass

    # ── Calories ─────────────────────────────────────────────────────────────
    # OFD gives kcal per 100g; scale to the product's total amount
    nutriments = product.get("nutriments", {})
    kcal_per_100 = (
        nutriments.get("energy-kcal_100g")
        or nutriments.get("energy-kcal")
    )
    if kcal_per_100 is not None and "amount" in partial and partial.get("unit") in ("g", "ml"):
        try:
            total_kcal = int(float(kcal_per_100) * partial["amount"] / 100)
            partial["estimated_calories"] = total_kcal
        except (ValueError, TypeError):
            pass

    # ── Category ─────────────────────────────────────────────────────────────
    categories = product.get("categories_hierarchy", [])
    if categories:
        # Take the last (most specific) category tag and clean it up
        raw_cat = categories[-1].split(":")[-1].replace("-", " ").strip().title()
        if raw_cat:
            partial["category"] = raw_cat

    return partial


# ── LLM fill-in ───────────────────────────────────────────────────────────────

_SYSTEM_PROMPT = (
    "You are a food product data assistant. "
    "The user provides known facts about a grocery product. "
    "Fill in the missing fields with realistic estimates based on your knowledge."
)

_FILL_PROMPT = """
Known product information:
{known_fields}

Today's date: {today}

Please estimate the MISSING fields and return a JSON object with ALL of the following fields:
{{
  "name": "<string>",
  "category": "<string, e.g. Dairy, Beverages, Snacks, Meat>",
  "expected_expiration_date": "<YYYY-MM-DD, estimated shelf life from today>",
  "amount": <float>,
  "unit": "<exactly 'ml', 'g', or 'pcs'>",
  "estimated_calories": <integer, total for the given amount>,
  "price": <float, realistic German supermarket price in EUR>,
  "confidence_score": <float 0.0-1.0>
}}

Do NOT change values that are already known. Only estimate the fields that are missing.
Respond with valid JSON only, no explanation.
""".strip()


async def _llm_fill_missing(partial: dict) -> dict:
    """
    Call the LLM to estimate all fields that couldn't be extracted from OFD.
    Merges LLM output with the partial dict (partial values take priority).
    """
    known_lines = "\n".join(f"  {k}: {v}" for k, v in partial.items())
    today = date.today().isoformat()
    prompt = _FILL_PROMPT.format(known_fields=known_lines, today=today)

    try:
        result = await call_llm(
            prompt=prompt,
            system_prompt=_SYSTEM_PROMPT,
            response_format={"type": "json_object"},
        )
    except LLMError as exc:
        logger.error("LLM fill-in failed: %s", exc)
        raise

    # Merge: OFD data overrides LLM estimates for the same key
    merged = {**result, **partial}
    return merged


# ── Public entry point ────────────────────────────────────────────────────────

async def analyse_barcode(
    db: Session,
    user_id: str,
    barcode: str,
) -> list[models.Item]:
    """
    Full pipeline: OFD lookup → LLM fill-in → DB persist → return Item list.

    Returns a single-element list containing the created Item, or raises
    on unrecoverable errors.
    """
    logger.info("Barcode scan: user_id=%s barcode=%s", user_id, barcode)

    # 1. Open Food Facts lookup (best-effort; may return empty dict)
    off_product = await _fetch_off_product(barcode)
    partial = _parse_off_product(off_product) if off_product else {}

    if not partial.get("name"):
        partial["name"] = f"Product {barcode}"  # bare minimum so LLM has context

    # 2. LLM estimates missing fields
    full = await _llm_fill_missing(partial)

    # 3. Validate via DetectedItem schema (handles type coercion + defaults)
    try:
        detected = DetectedItem.model_validate(full)
    except Exception as exc:
        logger.error("DetectedItem validation failed after LLM fill-in: %s | data=%s", exc, full)
        raise

    # 4. Persist to DB
    item = models.Item(
        user_id=user_id,
        name=detected.name,
        category=detected.category,
        expected_expiration_date=detected.expected_expiration_date,
        amount=detected.amount,
        unit=detected.unit,
        status=detected.status,
        estimated_calories=detected.estimated_calories,
        price=detected.price,
        confidence_score=detected.confidence_score,
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    logger.info(
        "Barcode %s → '%s' persisted as item id=%d for user_id=%s",
        barcode,
        item.name,
        item.id,
        user_id,
    )
    return [item]
