"""
SQLAlchemy ORM models.

Tables:
- users    – registered users via Google SSO
- products – food products detected per user, with expiry estimates
"""

from datetime import date, datetime
from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.database import Base


class User(Base):
    """Represents an application user authenticated via Google SSO."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    # ── Identity (from Google) ────────────────────────────────────────────────
    # google_sub is Google's stable, unique identifier for a user ("subject")
    # and serves as our primary user key. It never changes even if email changes.
    google_sub = Column(String(256), unique=True, nullable=False, index=True)
    user_id = Column(String(128), unique=True, nullable=False, index=True)  # kept as alias = google_sub
    email = Column(String(256), nullable=False, index=True)
    display_name = Column(String(256), nullable=True)
    avatar_url = Column(Text, nullable=True)  # Google profile picture URL

    # ── Timestamps ────────────────────────────────────────────────────────────
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    last_login_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship – cascade delete so products are removed with the user
    products = relationship(
        "Product", back_populates="owner", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<User email={self.email!r} google_sub={self.google_sub!r}>"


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
    expected_expiration_date = Column(Date, nullable=True)
    amount = Column(Float, nullable=False)
    unit = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False, default="new")
    estimated_calories = Column(Integer, nullable=False)
    price = Column(Float, nullable=True)
    confidence_score = Column(Float, nullable=True)  # 0.0 – 1.0

    # ── Source image ─────────────────────────────────────────────────────────
    image_path = Column(Text, nullable=True)  # path inside the container

    # ── Timestamps ───────────────────────────────────────────────────────────
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship back to User
    owner = relationship("User", back_populates="products")

    def __repr__(self) -> str:
        return f"<Product name={self.name!r} expiry={self.expected_expiration_date}>"
