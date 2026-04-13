import asyncio
import logging
from typing import AsyncGenerator

from sqlalchemy.orm import Session

from ..config import DURATION_TO_PAGES
from ..encryption import decrypt
from ..models import AppSettings, Story, StoryPage
from ..schemas import StoryCreate
from . import gemini_service, anthropic_service, image_generator

logger = logging.getLogger(__name__)


def _get_settings(db: Session) -> AppSettings:
    settings = db.query(AppSettings).first()
    if not settings:
        raise ValueError("Aucune configuration trouvée. Veuillez configurer vos clés API.")
    return settings


def _get_num_pages(duration: int) -> int:
    return DURATION_TO_PAGES.get(duration, max(DURATION_TO_PAGES.values()))


async def generate_story_text_only(
    db: Session,
    payload: StoryCreate,
) -> AsyncGenerator[dict, None]:
    """Generate story text without illustrations. Pages are saved with empty image_path."""
    settings = _get_settings(db)
    num_pages = _get_num_pages(payload.duration_minutes)

    yield {"event": "status", "data": "Génération du texte de l'histoire..."}

    custom_details = payload.custom_theme_details or ""

    try:
        if settings.llm_provider == "gemini":
            api_key = decrypt(settings.gemini_api_key)
            if not api_key:
                raise ValueError("Clé API Gemini non configurée.")
            story_data = await asyncio.to_thread(
                gemini_service.generate_story_text,
                api_key,
                settings.gemini_text_model,
                payload.child_name,
                payload.child_age,
                payload.child_gender,
                payload.theme,
                num_pages,
                custom_details,
            )
        else:
            api_key = decrypt(settings.anthropic_api_key)
            if not api_key:
                raise ValueError("Clé API Anthropic non configurée.")
            story_data = await asyncio.to_thread(
                anthropic_service.generate_story_text,
                api_key,
                settings.anthropic_model,
                payload.child_name,
                payload.child_age,
                payload.child_gender,
                payload.theme,
                num_pages,
                custom_details,
            )
    except Exception as e:
        logger.exception("Story text generation failed")
        yield {"event": "error", "data": f"Erreur de génération du texte : {e}"}
        return

    title = story_data.get("title", "Histoire sans titre")
    pages_data = story_data.get("pages", [])

    story = Story(
        title=title,
        child_name=payload.child_name,
        child_age=payload.child_age,
        child_gender=payload.child_gender,
        theme=payload.theme,
        custom_theme_details=custom_details,
        duration_minutes=payload.duration_minutes,
        status="text_ready",
    )
    db.add(story)
    db.commit()
    db.refresh(story)

    for i, page_data in enumerate(pages_data):
        page = StoryPage(
            story_id=story.id,
            page_number=i + 1,
            text_content=page_data.get("text", ""),
            image_path="",
            image_prompt=page_data.get("image_prompt", ""),
        )
        db.add(page)
    db.commit()

    yield {"event": "story_created", "data": str(story.id)}
    yield {"event": "done", "data": str(story.id)}


async def generate_images_for_story(
    db: Session,
    story_id: int,
) -> AsyncGenerator[dict, None]:
    """Generate illustrations for an existing story whose text is ready."""
    settings = _get_settings(db)
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        yield {"event": "error", "data": "Histoire introuvable."}
        return

    gemini_api_key = decrypt(settings.gemini_api_key)
    if not gemini_api_key:
        yield {"event": "error", "data": "Clé API Gemini requise pour les illustrations."}
        return

    story.status = "generating_images"
    db.commit()

    try:
        yield {"event": "status", "data": f"Génération des illustrations pour « {story.title} »..."}

        pages = story.pages
        IMAGE_DELAY_SECONDS = 5

        for i, page in enumerate(pages):
            page_num = page.page_number

            if page.image_path:
                yield {"event": "progress", "data": f"Page {page_num} — image existante, ignorée."}
                continue

            if i > 0:
                yield {
                    "event": "progress",
                    "data": f"Pause avant illustration {page_num} (rate-limit)...",
                }
                await asyncio.sleep(IMAGE_DELAY_SECONDS)

            yield {
                "event": "progress",
                "data": f"Illustration {page_num}/{len(pages)}...",
            }

            try:
                image_path = await asyncio.to_thread(
                    image_generator.generate_page_image,
                    gemini_api_key,
                    story.id,
                    page_num,
                    page.image_prompt,
                )
            except Exception:
                logger.exception("Image generation failed for page %d", page_num)
                image_path = ""

            page.image_path = image_path
            db.commit()

            yield {
                "event": "page_complete",
                "data": str(page_num),
            }

        yield {"event": "done", "data": str(story.id)}
    finally:
        # Always finalize status even if the client disconnects mid-stream
        db.refresh(story)
        all_done = all(p.image_path for p in story.pages)
        story.status = "complete" if all_done else "text_ready"
        db.commit()
        logger.info("Story %d status finalized to %s", story_id, story.status)


# Legacy: generate text + images in one shot (kept for backward compat)
async def generate_story(
    db: Session,
    payload: StoryCreate,
) -> AsyncGenerator[dict, None]:
    async for event in generate_story_text_only(db, payload):
        yield event
        if event.get("event") == "error":
            return
        if event.get("event") == "story_created":
            story_id = int(event["data"])

    async for event in generate_images_for_story(db, story_id):
        yield event
