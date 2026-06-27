"""
SQLAlchemy engine and session management.

- Uses SQLite with check_same_thread=False for FastAPI's async request handling.
- Provides a `get_db` dependency for use in route handlers.
- `init_db` creates all tables on startup.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)
settings = get_settings()

# SQLite requires connect_args={"check_same_thread": False} when used
# with a multi-threaded server like Uvicorn.
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=settings.DEBUG,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Shared declarative base for all ORM models."""
    pass


def get_db() -> Session:  # type: ignore[override]
    """
    FastAPI dependency that yields a database session and ensures it is
    closed after the request completes (even on exceptions).
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Create all tables defined by ORM models. Called once at startup."""
    # Import models here so SQLAlchemy registers them on Base.metadata
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    logger.info("Database initialised – all tables ensured.")
