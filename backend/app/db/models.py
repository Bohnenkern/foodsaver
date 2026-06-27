"""
SQLAlchemy ORM models.

Tables:
- users    – registered users (simulated by user_id string for now)
- products – food products detected per user, with expiry estimates
"""

from datetime import date, datetime
from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.database import Base


class User(Base):
    """Represents an application user (simulated – no password yet)."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(128), unique=True, nullable=False, index=True)
    display_name = Column(String(256), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship – cascade delete so products are removed with the user
    products = relationship(
        "Product", back_populates="owner", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<User user_id={self.user_id!r}>"


class Product(Base):
    """A food product detected from an uploaded image."""

    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)

    # ── User relation ────────────────────────────────────────────────────────
    user_id = Column(
        String(128),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # ── Product details (filled by LLM) ─────────────────────────────────────
    name = Column(String(256), nullable=False)
    category = Column(String(128), nullable=True)
    estimated_expiry_date = Column(Date, nullable=True)
    confidence_score = Column(Float, nullable=True)  # 0.0 – 1.0

    # ── Source image ─────────────────────────────────────────────────────────
    image_path = Column(Text, nullable=True)  # relative path inside the container

    # ── Timestamps ───────────────────────────────────────────────────────────
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship back to User
    owner = relationship("User", back_populates="products")

    def __repr__(self) -> str:
        return f"<Product name={self.name!r} expiry={self.estimated_expiry_date}>"
