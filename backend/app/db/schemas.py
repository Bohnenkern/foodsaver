"""
Pydantic schemas for request/response validation and serialisation.
"""

from datetime import date, datetime
from typing import Any, Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator


# ── User ─────────────────────────────────────────────────────────────────────

class UserRead(BaseModel):
    user_id: str  # = google_sub
    display_name: str | None = None
    email: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    last_login_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ── Authentication ────────────────────────────────────────────────────────────

class GoogleAuthRequest(BaseModel):
    """Payload sent by the frontend after Google sign-in."""
    credential: str = Field(..., description="Google ID token (JWT) from the frontend")


class TokenResponse(BaseModel):
    """Returned to the client after successful Google authentication."""
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: UserRead


# ── Item ─────────────────────────────────────────────────────────────────────

class ItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=256)
    category: str | None = None
    expected_expiration_date: date | None = None
    amount: float = 1.0
    unit: Literal["ml", "g", "pcs"] = "pcs"
    status: Literal["new", "opened", "cooked", "wasted"] = "new"
    estimated_calories: int = 0
    price: float | None = None
    confidence_score: float | None = Field(None, ge=0.0, le=1.0)


class ItemCreate(ItemBase):
    user_id: str
    image_path: str | None = None


class ItemRead(ItemBase):
    id: int
    user_id: str
    image_path: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator('status', mode='before')
    @classmethod
    def normalize_status(cls, v: object) -> object:
        """Accept both uppercase ('NEW') and lowercase ('new') status from the DB."""
        return v.lower() if isinstance(v, str) else v


# ── LLM Analysis ─────────────────────────────────────────────────────────────

class DetectedItem(BaseModel):
    """Single item as returned by the LLM."""
    name: str = Field(..., description="Name of the detected food item")
    category: str | None = Field(None, description="Category, e.g. Dairy, Vegetables, Meat, Bakery, Canned goods")
    expected_expiration_date: date | None = Field(
        None, description="Expected expiration date YYYY-MM-DD. Estimate from today={today} and typical shelf life."
    )
    amount: float = Field(1.0, description="Estimated quantity (number). E.g. 500 for 500g.")
    unit: Literal["ml", "g", "pcs"] = Field("pcs", description="Unit: 'pcs' for count, 'ml' for liquids, 'g' for solids.")
    status: Literal["new", "opened", "cooked", "wasted"] = Field("new", description="Always 'new' for freshly scanned items.")
    estimated_calories: int = Field(0, description="Estimated total calories for the given amount.")
    price: float | None = Field(None, description="Estimated realistic price in EUR. Best guess from product type and amount. If receipt, use printed price.")
    confidence_score: float | None = Field(None, ge=0.0, le=1.0, description="Confidence 0.0–1.0.")


class ImageAnalysisResponse(BaseModel):
    """Response returned by the image analysis endpoint."""
    items: list[ItemRead]
    raw_llm_response: dict[str, Any] | None = None
    message: str = "Analysis complete"


# ── Manual item create / update ───────────────────────────────────────────────

class ItemCreateManual(BaseModel):
    """Payload for manually adding an item (no image, user_id from JWT)."""
    name: str = Field(..., min_length=1, max_length=256)
    category: str | None = None
    expected_expiration_date: date | None = None
    amount: float = Field(1.0, gt=0)
    unit: Literal["ml", "g", "pcs"] = "pcs"
    estimated_calories: int = Field(0, ge=0)
    price: float | None = Field(None, ge=0)


class ItemUpdate(BaseModel):
    """Partial update — all fields optional."""
    name: str | None = Field(None, min_length=1, max_length=256)
    category: str | None = None
    expected_expiration_date: date | None = None
    amount: float | None = Field(None, gt=0)
    unit: Literal["ml", "g", "pcs"] | None = None
    estimated_calories: int | None = Field(None, ge=0)
    price: float | None = Field(None, ge=0)


class ConsumePartialRequest(BaseModel):
    amount_consumed: float = Field(..., gt=0)


class ConsumePartialResponse(BaseModel):
    finalized: bool
    item: ItemRead | None = None


# ── Savings summary ───────────────────────────────────────────────────────────

class SavingsSummaryResponse(BaseModel):
    total_saved_eur: float
    total_wasted_eur: float
    items_rescued: int
    items_wasted: int
    streak_days: int


# ── Generic ──────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    environment: str
    version: str = "0.1.0"


class ErrorResponse(BaseModel):
    detail: str


# ── Leaderboard ───────────────────────────────────────────────────────────────

class LeaderboardEntry(BaseModel):
    """One row in the public leaderboard."""
    rank: int
    user_id: str
    display_name: str | None = None
    avatar_url: str | None = None
    total_saved_eur: float
    items_rescued: int

    model_config = ConfigDict(from_attributes=True)