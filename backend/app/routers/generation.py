import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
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


def _sse_response(async_gen):
    async def event_stream():
        try:
            async for event in async_gen:
                evt = event.get("event", "message")
                data = event.get("data", "")
                yield f"event: {evt}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
        except Exception:
            logger.exception("SSE stream error")
        finally:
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
    return _sse_response(generate_story(db, payload))


@router.post("/story-text")
async def generate_story_text_endpoint(
    payload: StoryCreate,
    db: Session = Depends(get_db),
):
    """Generate story text only. Images can be triggered separately afterwards."""
    return _sse_response(generate_story_text_only(db, payload))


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
    return _sse_response(generate_images_for_story(db, story_id))
