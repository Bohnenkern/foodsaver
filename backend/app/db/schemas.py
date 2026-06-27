"""
Pydantic schemas for request/response validation and serialisation.

Naming convention:
  <Model>Base   – shared fields
  <Model>Create – fields required for creation (input)
  <Model>Read   – fields returned to the client (output, includes DB-generated fields)
"""

from datetime import date, datetime
from typing import Any
from pydantic import BaseModel, Field, ConfigDict


# ── User ─────────────────────────────────────────────────────────────────────


class UserBase(BaseModel):
    user_id: str = Field(..., description="Internal user identifier (= google_sub)")
    email: str
    display_name: str | None = None
    avatar_url: str | None = None


class UserRead(UserBase):
    id: int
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


# ── Product ──────────────────────────────────────────────────────────────────


class ProductBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=256)
    category: str | None = None
    estimated_expiry_date: date | None = None
    confidence_score: float | None = Field(None, ge=0.0, le=1.0)


class ProductCreate(ProductBase):
    user_id: str
    image_path: str | None = None


class ProductRead(ProductBase):
    id: int
    user_id: str
    image_path: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ── LLM Analysis ─────────────────────────────────────────────────────────────


class DetectedProduct(BaseModel):
    """Single product as returned by the LLM."""
    name: str
    category: str | None = None
    estimated_expiry_date: date | None = None
    confidence_score: float | None = Field(None, ge=0.0, le=1.0)


class ImageAnalysisResponse(BaseModel):
    """Response returned by the image analysis endpoint."""
    products: list[ProductRead]
    raw_llm_response: dict[str, Any] | None = None
    message: str = "Analysis complete"


# ── Generic ──────────────────────────────────────────────────────────────────


class HealthResponse(BaseModel):
    status: str
    environment: str
    version: str = "0.1.0"


class ErrorResponse(BaseModel):
    detail: str
