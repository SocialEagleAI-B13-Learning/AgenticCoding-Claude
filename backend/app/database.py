"""Database engine, session factory and FastAPI dependency."""

import logging
import os
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db_url import normalize_database_url
from app.models.base import Base

logger = logging.getLogger(__name__)


def _get_database_url() -> str:
    try:
        from app.config import settings

        return str(settings.DATABASE_URL)
    except (ImportError, AttributeError):
        logger.debug("app.config unavailable; reading DATABASE_URL from environment")
        return os.environ.get("DATABASE_URL", "postgresql://user:pass@localhost:5432/db")


DATABASE_URL: str = normalize_database_url(_get_database_url())

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


__all__ = ["Base", "engine", "SessionLocal", "get_db", "DATABASE_URL"]
