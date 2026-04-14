from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from .database import Base


def _utcnow():
    return datetime.now(timezone.utc)


class AppSettings(Base):
    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True, default=1)
    llm_provider = Column(String(20), default="gemini")
    gemini_api_key = Column(Text, default="")
    gemini_text_model = Column(String(100), default="gemini-2.5-flash")
    anthropic_api_key = Column(Text, default="")
    anthropic_model = Column(String(100), default="claude-opus-4-6")
    ollama_url = Column(String(500), default="http://host.docker.internal:11434")
    ollama_model = Column(String(200), default="qwen3.5:27b")
    image_provider = Column(String(20), default="gemini")
    comfyui_url = Column(String(500), default="http://host.docker.internal:8188")
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)


class Story(Base):
    __tablename__ = "stories"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(300), nullable=False)
    child_name = Column(String(100), nullable=False)
    child_age = Column(Integer, nullable=False)
    child_gender = Column(String(10), nullable=False)
    theme = Column(String(100), nullable=False)
    custom_theme_details = Column(Text, default="")
    duration_minutes = Column(Integer, nullable=False)
    status = Column(String(20), default="generating")
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    pages = relationship(
        "StoryPage", back_populates="story", cascade="all, delete-orphan",
        order_by="StoryPage.page_number",
    )


class StoryPage(Base):
    __tablename__ = "story_pages"

    id = Column(Integer, primary_key=True, index=True)
    story_id = Column(Integer, ForeignKey("stories.id", ondelete="CASCADE"), nullable=False)
    page_number = Column(Integer, nullable=False)
    text_content = Column(Text, nullable=False)
    image_path = Column(String(500), default="")
    image_prompt = Column(Text, default="")
    created_at = Column(DateTime, default=_utcnow)

    story = relationship("Story", back_populates="pages")
