import logging

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base

from .config import DATABASE_URL

logger = logging.getLogger(__name__)

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _run_migrations():
    """Add columns that may be missing in existing SQLite databases."""
    inspector = inspect(engine)
    if "stories" in inspector.get_table_names():
        columns = {c["name"] for c in inspector.get_columns("stories")}
        if "custom_theme_details" not in columns:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE stories ADD COLUMN custom_theme_details TEXT DEFAULT ''")
                )
            logger.info("Migration: added custom_theme_details column to stories")


def _fix_stuck_stories():
    """Reset stories stuck in a transient status after an unclean shutdown."""
    with engine.begin() as conn:
        result = conn.execute(
            text(
                "UPDATE stories SET status = 'text_ready' "
                "WHERE status IN ('generating', 'generating_images')"
            )
        )
        if result.rowcount:
            logger.info(
                "Startup fix: reset %d stuck stories to text_ready", result.rowcount
            )


def init_db():
    Base.metadata.create_all(bind=engine)
    _run_migrations()
    _fix_stuck_stories()
