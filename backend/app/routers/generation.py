import json
import logging
import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Story
from ..schemas import StoryCreate
from ..services.story_generator import (
    generate_story,
    generate_story_text_only,
    generate_images_for_story,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/generate", tags=["generation"])


def _sse_response(async_gen, label: str = "sse"):
    async def event_stream():
        t0 = time.monotonic()
        event_count = 0
        logger.info("SSE stream opened: %s", label)
        try:
            async for event in async_gen:
                evt = event.get("event", "message")
                data = event.get("data", "")
                if evt == "keepalive":
                    yield ": keepalive\n\n"
                else:
                    yield f"event: {evt}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
                    event_count += 1
        except Exception:
            logger.exception("SSE stream error: %s", label)
        finally:
            elapsed = time.monotonic() - t0
            logger.info(
                "SSE stream closed: %s events=%d elapsed=%.1fs",
                label, event_count, elapsed,
            )
            await async_gen.aclose()

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/story")
async def generate_story_endpoint(
    payload: StoryCreate,
    db: Session = Depends(get_db),
):
    """Generate a full story with text + illustrations (legacy, all-in-one)."""
    return _sse_response(generate_story(db, payload), label=f"story-full:{payload.theme}")


@router.post("/story-text")
async def generate_story_text_endpoint(
    payload: StoryCreate,
    db: Session = Depends(get_db),
):
    """Generate story text only. Images can be triggered separately afterwards."""
    return _sse_response(
        generate_story_text_only(db, payload),
        label=f"story-text:{payload.theme}",
    )


@router.post("/story/{story_id}/images")
async def generate_images_endpoint(
    story_id: int,
    db: Session = Depends(get_db),
):
    """Generate illustrations for an existing story."""
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Histoire introuvable.")
    if story.status not in ("text_ready", "complete", "error"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La génération d'images est déjà en cours.",
        )
    return _sse_response(
        generate_images_for_story(db, story_id),
        label=f"story-images:{story_id}",
    )
