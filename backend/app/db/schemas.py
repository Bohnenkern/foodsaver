"""
Pydantic schemas for request/response validation and serialisation.
"""

from datetime import date, datetime
from typing import Any
from pydantic import BaseModel, Field, ConfigDict


class UserCreate(BaseModel):
    display_name: str | None = Field(None, max_length=256)
    email: str | None = Field(None, max_length=256)
    password: str | None = Field(None, max_length=256)
    google_id: str | None = Field(None, max_length=256)


class UserRead(BaseModel):
    user_id: int
    display_name: str | None = None
    email: str | None = None
    google_id: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=256)
    category: str | None = None
    estimated_expiry_date: date | None = None
    price: float | None = None
    amount: float = Field(1.0, gt=0)
    unit: str = "pcs"
    status: str = "NEW"
    estimated_calories: int = Field(0, ge=0)
    confidence_score: float | None = Field(None, ge=0.0, le=1.0)


class ProductCreate(ProductBase):
    user_id: int
    image_path: str | None = None


class ProductRead(ProductBase):
    id: int
    user_id: int
    image_path: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DetectedProduct(BaseModel):
    """Single product as returned by the LLM."""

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

    products: list[ProductRead]
    raw_llm_response: dict[str, Any] | None = None
    message: str = "Analysis complete"


class HealthResponse(BaseModel):
    status: str
    environment: str
    version: str = "0.1.0"


class ErrorResponse(BaseModel):
    detail: str