from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, constr, conint


# ---------- Settings ----------

class SettingsUpdate(BaseModel):
    llm_provider: Optional[str] = Field(None, pattern="^(gemini|anthropic|ollama)$")
    gemini_api_key: Optional[str] = None
    gemini_text_model: Optional[str] = None
    anthropic_api_key: Optional[str] = None
    anthropic_model: Optional[str] = None
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    image_provider: Optional[str] = Field(None, pattern="^(gemini|comfyui)$")
    comfyui_url: Optional[str] = None


class SettingsOut(BaseModel):
    llm_provider: str
    gemini_api_key_set: bool
    gemini_text_model: str
    anthropic_api_key_set: bool
    anthropic_model: str
    ollama_url: str
    ollama_model: str
    image_provider: str
    comfyui_url: str

    model_config = {"from_attributes": True}


# ---------- Story Page ----------

class StoryPageOut(BaseModel):
    id: int
    page_number: int
    text_content: str
    image_path: str
    image_prompt: str

    model_config = {"from_attributes": True}


class StoryPageUpdate(BaseModel):
    text_content: Optional[str] = None
    image_prompt: Optional[str] = None


# ---------- Story ----------

class StoryCreate(BaseModel):
    child_name: constr(min_length=1, max_length=100)
    child_age: conint(ge=1, le=12)
    child_gender: str = Field(..., pattern="^(garçon|fille)$")
    theme: constr(min_length=1, max_length=100)
    custom_theme_details: Optional[str] = Field(None, max_length=2000)
    duration_minutes: int = Field(..., ge=5, le=20)


class StoryOut(BaseModel):
    id: int
    title: str
    child_name: str
    child_age: int
    child_gender: str
    theme: str
    duration_minutes: int
    status: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    pages: list[StoryPageOut] = []

    model_config = {"from_attributes": True}


class StorySummary(BaseModel):
    id: int
    title: str
    child_name: str
    child_age: int
    theme: str
    duration_minutes: int
    status: str
    created_at: datetime
    cover_image: str = ""

    model_config = {"from_attributes": True}


class RegenerateImageRequest(BaseModel):
    image_prompt: Optional[str] = None
