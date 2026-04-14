import asyncio
import logging
import queue
import time
from typing import AsyncGenerator

from sqlalchemy.orm import Session

from ..config import DURATION_TO_PAGES
from ..encryption import decrypt
from ..models import AppSettings, Story, StoryPage
from ..schemas import StoryCreate
from . import gemini_service, anthropic_service, ollama_service, image_generator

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
    provider = settings.llm_provider

    logger.info(
        "Starting text generation: provider=%s theme=%s child=%s age=%d pages=%d",
        provider, payload.theme, payload.child_name, payload.child_age, num_pages,
    )

    yield {"event": "status", "data": "Génération du texte de l'histoire..."}

    custom_details = payload.custom_theme_details or ""
    t0 = time.monotonic()

    try:
        if provider == "gemini":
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
        elif provider == "ollama":
            ollama_url = settings.ollama_url or "http://host.docker.internal:11434"
            ollama_model = settings.ollama_model or "qwen3.5:27b"

            progress_q: queue.Queue[tuple[int, int]] = queue.Queue()

            def _on_progress(content_tokens: int, thinking_tokens: int):
                progress_q.put_nowait((content_tokens, thinking_tokens))

            gen_task = asyncio.get_event_loop().run_in_executor(
                None,
                lambda: ollama_service.generate_story_text(
                    ollama_url,
                    ollama_model,
                    payload.child_name,
                    payload.child_age,
                    payload.child_gender,
                    payload.theme,
                    num_pages,
                    custom_details,
                    on_progress=_on_progress,
                ),
            )

            best_content, best_thinking = 0, 0
            while not gen_task.done():
                await asyncio.sleep(3.0)
                try:
                    while True:
                        c, t = progress_q.get_nowait()
                        if c == -1:
                            best_content, best_thinking = 0, 0
                            yield {
                                "event": "progress",
                                "data": "Réponse insuffisante, nouvelle tentative…",
                            }
                            continue
                        best_content = max(best_content, c)
                        best_thinking = max(best_thinking, t)
                except queue.Empty:
                    pass

                if best_content > 0:
                    yield {
                        "event": "progress",
                        "data": f"Écriture de l'histoire… ({best_content} tokens)",
                    }
                elif best_thinking > 0:
                    yield {
                        "event": "progress",
                        "data": f"Le modèle réfléchit… ({best_thinking} tokens)",
                    }
                else:
                    yield {"event": "keepalive", "data": ""}

            story_data = gen_task.result()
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
        elapsed = time.monotonic() - t0
        logger.exception("Text generation failed after %.1fs (provider=%s)", elapsed, provider)
        yield {"event": "error", "data": f"Erreur de génération du texte : {e}"}
        return

    elapsed = time.monotonic() - t0
    title = story_data.get("title", "Histoire sans titre")
    pages_data = story_data.get("pages", [])
    logger.info(
        "Text generation complete: provider=%s title='%s' pages=%d elapsed=%.1fs",
        provider, title, len(pages_data), elapsed,
    )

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
    logger.info("Story %d saved to database", story.id)

    for i, page_data in enumerate(pages_data):
        if isinstance(page_data, dict):
            text = page_data.get("text", "")
            prompt = page_data.get("image_prompt", "")
        elif isinstance(page_data, str):
            text = page_data
            prompt = ""
            logger.warning("Story %d page %d: got string instead of dict, no image_prompt", story.id, i + 1)
        else:
            text = str(page_data)
            prompt = ""
            logger.warning("Story %d page %d: unexpected type %s", story.id, i + 1, type(page_data))

        page = StoryPage(
            story_id=story.id,
            page_number=i + 1,
            text_content=text,
            image_path="",
            image_prompt=prompt,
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

    img_provider = getattr(settings, "image_provider", "gemini") or "gemini"
    comfyui_url = getattr(settings, "comfyui_url", "") or ""

    gemini_api_key = ""
    if img_provider == "gemini":
        gemini_api_key = decrypt(settings.gemini_api_key)
        if not gemini_api_key:
            yield {"event": "error", "data": "Clé API Gemini requise pour les illustrations."}
            return

    story.status = "generating_images"
    db.commit()
    logger.info(
        "Starting image generation: story_id=%d provider=%s pages=%d",
        story_id, img_provider, len(story.pages),
    )

    try:
        provider_label = "ComfyUI (local)" if img_provider == "comfyui" else "Gemini API"
        yield {"event": "status", "data": f"Génération des illustrations via {provider_label} pour « {story.title} »..."}

        pages = story.pages
        IMAGE_DELAY_SECONDS = 5 if img_provider == "gemini" else 1

        for i, page in enumerate(pages):
            page_num = page.page_number

            if page.image_path:
                yield {"event": "progress", "data": f"Page {page_num} — image existante, ignorée."}
                continue

            if i > 0:
                yield {
                    "event": "progress",
                    "data": f"Pause avant illustration {page_num}...",
                }
                await asyncio.sleep(IMAGE_DELAY_SECONDS)

            yield {
                "event": "progress",
                "data": f"Illustration {page_num}/{len(pages)}...",
            }

            try:
                image_path = await asyncio.to_thread(
                    image_generator.generate_page_image,
                    story.id,
                    page_num,
                    page.image_prompt,
                    image_provider=img_provider,
                    api_key=gemini_api_key,
                    comfyui_url=comfyui_url,
                )
            except Exception:
                logger.exception(
                    "Image generation failed: story_id=%d page=%d provider=%s",
                    story.id, page_num, img_provider,
                )
                image_path = ""

            page.image_path = image_path
            db.commit()
            logger.info(
                "Image done: story_id=%d page=%d/%d path=%s",
                story.id, page_num, len(pages), image_path or "(failed)",
            )

            yield {
                "event": "page_complete",
                "data": str(page_num),
            }

        yield {"event": "done", "data": str(story.id)}
    finally:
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
