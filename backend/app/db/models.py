"""
SQLAlchemy ORM models.

Tables:
- users    – registered users via Google SSO
- products – food products detected per user, with expiry estimates
"""

from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Text, Enum
from sqlalchemy.orm import relationship
from app.db.database import Base


class User(Base):
    """Represents an application user authenticated via Google SSO."""

    __tablename__ = "users"
    __table_args__ = {"sqlite_autoincrement": True}

    user_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    display_name = Column(String(256))
    email = Column(String(256), nullable=False, default="")
    password_hash = Column(String(256), nullable=False, default="")
    google_sub = Column(String(256),unique=True, nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    avatar_url = Column(Text, nullable=True)  # Google profile picture URL
    last_login_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Cascade delete so items are removed with the user.
    items = relationship(
        "Item", back_populates="owner", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<User email={self.email!r} google_sub={self.google_sub!r}>"


class Item(Base):
    """A food item detected from an uploaded image."""

    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)

    # User relation.
    user_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Item details.
    name = Column(String(256), nullable=False)
    category = Column(String(128))
    estimated_expiry_date = Column(Date)
    price = Column(Float)
    amount = Column(Float, nullable=False, default=1.0)
    unit = Column(Enum("ml", "g", "pcs"), nullable=False, default="pcs")
    status = Column(Enum("NEW", "OPENED", "COOKED", "WASTED"), nullable=False, default="NEW")
    estimated_calories = Column(Integer, nullable=False, default=0)
    # Timestamps.
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationship back to User.
    owner = relationship("User", back_populates="items")

    def __repr__(self) -> str:
        return f"<Item name={self.name!r} expiry={self.expected_expiration_date}>"
