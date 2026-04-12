import logging
from pathlib import Path

from ..config import IMAGES_DIR, IMAGE_STYLE_PROMPT
from . import gemini_service

logger = logging.getLogger(__name__)


def generate_page_image(
    api_key: str,
    story_id: int,
    page_number: int,
    image_prompt: str,
) -> str:
    """Generate and save an illustration. Returns the relative image path."""
    story_dir = IMAGES_DIR / str(story_id)
    story_dir.mkdir(parents=True, exist_ok=True)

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
    api_key: str,
    story_id: int,
    page_number: int,
    image_prompt: str,
) -> str:
    """Regenerate an illustration for an existing page."""
    return generate_page_image(api_key, story_id, page_number, image_prompt)


def delete_story_images(story_id: int) -> None:
    """Remove all images for a story."""
    story_dir = IMAGES_DIR / str(story_id)
    if story_dir.exists():
        for f in story_dir.iterdir():
            f.unlink()
        story_dir.rmdir()
