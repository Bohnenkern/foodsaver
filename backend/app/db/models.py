"""
SQLAlchemy ORM models.

Tables:
- users    – registered users via Google SSO
- items    – food items detected per user, with expiry estimates
"""

from datetime import datetime

from sqlalchemy import Column, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


class User(Base):
    """Represents an application user authenticated via Google SSO."""

    __tablename__ = "users"

    # user_id = google_sub string (stable Google identifier used as PK and FK target)
    user_id = Column(String(256), primary_key=True, index=True)
    google_sub = Column(String(256), unique=True, nullable=False, index=True)
    email = Column(String(256), nullable=False, default="")
    display_name = Column(String(256), nullable=True)
    avatar_url = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    last_login_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    total_saved_eur = Column(Float, nullable=False, default=0.0, server_default="0.0")
    total_wasted_eur = Column(Float, nullable=False, default=0.0, server_default="0.0")
    last_waste_at = Column(DateTime, nullable=True)
    items_rescued = Column(Integer, nullable=False, default=0, server_default="0")
    items_wasted = Column(Integer, nullable=False, default=0, server_default="0")

    # Cascade delete so items are removed with the user.
    items = relationship("Item", back_populates="owner", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<User email={self.email!r} google_sub={self.google_sub!r}>"


class Item(Base):
    """A food item detected from an uploaded image."""

    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)

    # User relation – FK to users.user_id (String)
    user_id = Column(
        String(256),
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Item details (filled by LLM)
    name = Column(String(256), nullable=False)
    category = Column(String(128), nullable=True)
    expected_expiration_date = Column(Date, nullable=True)
    amount = Column(Float, nullable=False, default=1.0)
    unit = Column(String(32), nullable=False, default="pcs")  # ml | g | pcs
    status = Column(
        String(32), nullable=False, default="NEW"
    )  # NEW | OPENED | COOKED | WASTED
    estimated_calories = Column(Integer, nullable=False, default=0)
    price = Column(Float, nullable=True)
    confidence_score = Column(Float, nullable=True)  # 0.0 – 1.0

    # Source image
    image_path = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship back to User.
    owner = relationship("User", back_populates="items")

    def __repr__(self) -> str:
        return f"<Item name={self.name!r} expiry={self.expected_expiration_date}>"
