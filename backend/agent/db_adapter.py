"""
SQLiteDatabaseAdapter - concrete implementation of DatabaseInterface.

Wraps an SQLAlchemy Session scoped to a single authenticated user.
All operations are user-scoped via user_id; no row from another user
can ever be read or mutated here.

Design constraints:
- No LLM calls. Pure data access only.
- Expiration date reevaluation on status changes is deferred to a future feature.
"""

import logging
from datetime import date
from threading import RLock
from typing import List, Literal

from app.db import models
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


class SQLiteDatabaseAdapter:
    """
    Implements the DatabaseInterface protocol against SQLite via SQLAlchemy.
    Instantiated per-request with the current user's session and user_id.
    """

    def __init__(self, db: Session, user_id: str) -> None:
        self._db = db
        self._user_id = user_id
        self._lock = RLock()

    # Helpers

    def _parse_date(self, value: str | None) -> date | None:
        """Convert an ISO date string to a date object, or return None on failure."""
        if not value:
            return None
        try:
            return date.fromisoformat(value)
        except ValueError:
            logger.warning("Could not parse date string: %r", value)
            return None

    def _get_item(self, item_id: int) -> models.Item | None:
        """Fetch an item by ID, scoped to the current user."""
        with self._lock:
            return (
                self._db.query(models.Item)
                .filter(
                    models.Item.id == item_id,
                    models.Item.user_id == self._user_id,
                )
                .first()
            )

    # DatabaseInterface methods

    def add_items(self, items) -> None:
        """
        Insert a list of FoodItemSchema items as Product rows for the current user.
        Maps FoodItemSchema fields to the Item ORM columns.
        """
        with self._lock:
            for item in items:
                product = models.Item(
                    user_id=self._user_id,
                    name=item.name,
                    category=item.category,
                    expected_expiration_date=self._parse_date(
                        item.expected_expiration_date
                    ),
                    amount=item.amount,
                    unit=item.unit,
                    status=item.status,
                    estimated_calories=item.estimated_calories,
                    price=item.price,
                )
                self._db.add(product)

            self._db.commit()
            logger.info("Inserted %d item(s) for user_id=%s", len(items), self._user_id)

    def search_items(self, query: str) -> List[dict]:
        """
        Case-insensitive partial name search scoped to the current user.
        Returns enough fields for the agent to identify and act on a specific row.
        Results are ordered by expiration date ascending (soonest first).
        """
        with self._lock:
            results = (
                self._db.query(models.Item)
                .filter(
                    models.Item.user_id == self._user_id,
                    models.Item.name.ilike(f"%{query}%"),
                )
                .order_by(
                    models.Item.expected_expiration_date.is_(None),
                    models.Item.expected_expiration_date.asc(),
                )
                .all()
            )

            return [
                {
                    "id": p.id,
                    "name": p.name,
                    "category": p.category,
                    "status": p.status,
                    "amount": p.amount,
                    "unit": p.unit,
                    "expected_expiration_date": str(p.expected_expiration_date)
                    if p.expected_expiration_date
                    else None,
                }
                for p in results
            ]

    def update_item_status(
        self,
        item_id: int,
        action: Literal["opened", "wasted", "consumed", "deleted"],
    ) -> str:
        """
        Update or remove a product by ID.
        - 'opened' / 'wasted': sets the status field, row is retained.
        - 'consumed' / 'deleted': hard-deletes the row.
        """
        with self._lock:
            product = self._get_item(item_id)
            if product is None:
                return f"No item with id={item_id} found in your inventory."

            name = product.name

            if action in ("consumed", "deleted"):
                self._db.delete(product)
                self._db.commit()
                logger.info(
                    "Deleted item id=%d ('%s') for user_id=%s",
                    item_id,
                    name,
                    self._user_id,
                )
                return f"'{name}' has been removed from your inventory."

            product.status = action.upper()
            self._db.commit()
            logger.info(
                "Updated product id=%d ('%s') to status='%s' for user_id=%s",
                item_id,
                name,
                action,
                self._user_id,
            )
            return f"'{name}' marked as '{action}'."

    def remove_item(self, item_id: int) -> str:
        """
        Hard-delete an item by ID.
        Use when the user explicitly asks to remove or delete an item.
        """
        with self._lock:
            product = self._get_item(item_id)
            if product is None:
                return f"No item with id={item_id} found in your inventory."

            name = product.name
            self._db.delete(product)
            self._db.commit()
            logger.info(
                "Removed product id=%d ('%s') for user_id=%s",
                item_id,
                name,
                self._user_id,
            )
            return f"'{name}' has been deleted from your inventory."

    def process_cooked_meal(self, new_dish, ingredient_ids: List[int]) -> str:
        """
        Delete consumed ingredient rows by ID and insert the resulting dish as a new product.
        Ingredients not found (already deleted, wrong id) are skipped with a warning.
        """
        with self._lock:
            deleted_names: List[str] = []

            for iid in ingredient_ids:
                product = self._get_item(iid)
                if product is None:
                    logger.warning(
                        "Ingredient id=%d not found for user_id=%s during cook - skipping.",
                        iid,
                        self._user_id,
                    )
                    continue
                deleted_names.append(product.name)
                self._db.delete(product)

            dish = models.Item(
                user_id=self._user_id,
                name=new_dish.name,
                category=new_dish.category,
                expected_expiration_date=self._parse_date(
                    new_dish.expected_expiration_date
                ),
                amount=new_dish.amount,
                unit=new_dish.unit,
                status="COOKED",
                estimated_calories=new_dish.estimated_calories,
                price=new_dish.price,
            )
            self._db.add(dish)
            self._db.commit()

            ingredients_str = ", ".join(deleted_names) if deleted_names else "none"
            logger.info(
                "Logged dish '%s' for user_id=%s, consumed ingredients: %s",
                new_dish.name,
                self._user_id,
                ingredients_str,
            )
            return (
                f"Logged '{new_dish.name}'. Consumed ingredients removed: "
                f"{ingredients_str}."
            )
