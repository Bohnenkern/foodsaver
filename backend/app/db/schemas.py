"""
Pydantic schemas for request/response validation and serialisation.
"""

from datetime import date, datetime
from typing import Any, Literal
from pydantic import BaseModel, Field, ConfigDict


class UserCreate(BaseModel):
    display_name: str | None = Field(None, max_length=256)
    email: str | None = Field(None, max_length=256)
    password: str | None = Field(None, max_length=256)
    google_sub: str | None = Field(None, max_length=256)


class UserRead(BaseModel):
    user_id: int
    display_name: str | None = None
    email: str | None = None
    google_sub: str | None = None
    created_at: datetime
    last_login_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserRegister(BaseModel):
    email: str
    display_name: str | None = None
    password: str
    
class UserLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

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


class ItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=256)
    category: str | None = None
    expected_expiration_date: date | None = None
    amount: float
    unit: Literal["ml", "g", "pcs"]
    status: Literal["new", "opened", "cooked", "wasted"] = "new"
    estimated_calories: int
    price: float | None = None


class ItemRead(ItemBase):
    id: int
    user_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ── LLM Analysis ─────────────────────────────────────────────────────────────


class DetectedItem(BaseModel):
    """Single Item as returned by the LLM."""

    name: str
    category: str | None = None
    estimated_expiry_date: date | None = None
    price: float | None = None
    amount: float = Field(1.0, gt=0)
    unit: str = "pcs"
    status: str = "NEW"
    estimated_calories: int = Field(0, ge=0)
    confidence_score: float | None = Field(None, ge=0.0, le=1.0)


class ImageAnalysisResponse(BaseModel):
    """Response returned by the image analysis endpoint."""
    items: list[ItemRead]
    raw_llm_response: dict[str, Any] | None = None
    message: str = "Analysis complete"


class HealthResponse(BaseModel):
    status: str
    environment: str
    version: str = "0.1.0"


class ErrorResponse(BaseModel):
    detail: str