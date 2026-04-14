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

    if "app_settings" in inspector.get_table_names():
        columns = {c["name"] for c in inspector.get_columns("app_settings")}
        with engine.begin() as conn:
            if "ollama_url" not in columns:
                conn.execute(
                    text(
                        "ALTER TABLE app_settings ADD COLUMN ollama_url VARCHAR(500) "
                        "DEFAULT 'http://host.docker.internal:11434'"
                    )
                )
                logger.info("Migration: added ollama_url column to app_settings")
            if "ollama_model" not in columns:
                conn.execute(
                    text(
                        "ALTER TABLE app_settings ADD COLUMN ollama_model VARCHAR(200) "
                        "DEFAULT 'qwen3.5:27b'"
                    )
                )
                logger.info("Migration: added ollama_model column to app_settings")
            if "image_provider" not in columns:
                conn.execute(
                    text(
                        "ALTER TABLE app_settings ADD COLUMN image_provider VARCHAR(20) "
                        "DEFAULT 'gemini'"
                    )
                )
                logger.info("Migration: added image_provider column to app_settings")
            if "comfyui_url" not in columns:
                conn.execute(
                    text(
                        "ALTER TABLE app_settings ADD COLUMN comfyui_url VARCHAR(500) "
                        "DEFAULT 'http://host.docker.internal:8188'"
                    )
                )
                logger.info("Migration: added comfyui_url column to app_settings")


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
