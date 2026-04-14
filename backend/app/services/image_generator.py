import logging
from pathlib import Path

from ..config import IMAGES_DIR, IMAGE_STYLE_PROMPT
from . import gemini_service, comfyui_service

logger = logging.getLogger(__name__)

COMFYUI_STYLE_PROMPT = (
    "children's book illustration, warm soft watercolour, "
    "rounded friendly characters, vibrant pastel colours, "
    "no text, no scary elements, safe for young children"
)


def generate_page_image(
    story_id: int,
    page_number: int,
    image_prompt: str,
    *,
    image_provider: str = "gemini",
    api_key: str = "",
    comfyui_url: str = "",
) -> str:
    """Generate and save an illustration. Returns the relative image path."""
    story_dir = IMAGES_DIR / str(story_id)
    story_dir.mkdir(parents=True, exist_ok=True)

    if image_provider == "comfyui":
        full_prompt = f"{image_prompt}, {COMFYUI_STYLE_PROMPT}"
        image_bytes = comfyui_service.generate_image(comfyui_url, full_prompt)
    else:
        full_prompt = f"{image_prompt}. {IMAGE_STYLE_PROMPT}"
        image_bytes = gemini_service.generate_image(api_key, full_prompt)

    if image_bytes is None:
        logger.error("Image generation failed for story %d page %d", story_id, page_number)
        return ""

    filename = f"page_{page_number}.png"
    filepath = story_dir / filename
    filepath.write_bytes(image_bytes)

    return f"{story_id}/{filename}"


def regenerate_page_image(
    story_id: int,
    page_number: int,
    image_prompt: str,
    *,
    image_provider: str = "gemini",
    api_key: str = "",
    comfyui_url: str = "",
) -> str:
    """Regenerate an illustration for an existing page."""
    return generate_page_image(
        story_id, page_number, image_prompt,
        image_provider=image_provider,
        api_key=api_key,
        comfyui_url=comfyui_url,
    )


def delete_story_images(story_id: int) -> None:
    """Remove all images for a story."""
    story_dir = IMAGES_DIR / str(story_id)
    if story_dir.exists():
        for f in story_dir.iterdir():
            f.unlink()
        story_dir.rmdir()
