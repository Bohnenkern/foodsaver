"""
SQLAlchemy engine and session management.

- Uses SQLite with check_same_thread=False for FastAPI's async request handling.
- Provides a `get_db` dependency for use in route handlers.
- `init_db` creates all tables on startup.
"""

from sqlalchemy import create_engine, text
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
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Add columns that may be missing from databases created before they were introduced.
    new_columns = [
        "ALTER TABLE users ADD COLUMN total_saved_eur REAL NOT NULL DEFAULT 0.0",
        "ALTER TABLE users ADD COLUMN total_wasted_eur REAL NOT NULL DEFAULT 0.0",
        "ALTER TABLE users ADD COLUMN last_waste_at DATETIME",
        "ALTER TABLE users ADD COLUMN items_rescued INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE users ADD COLUMN items_wasted INTEGER NOT NULL DEFAULT 0",
    ]
    with engine.connect() as conn:
        for stmt in new_columns:
            try:
                conn.execute(text(stmt))
                conn.commit()
            except Exception:
                pass  # column already exists

    logger.info("Database initialised – all tables ensured.")
