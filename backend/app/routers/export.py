from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Story
from ..services.exporter import export_html, export_epub

router = APIRouter(prefix="/stories", tags=["export"])


def _get_story(story_id: int, db: Session) -> Story:
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Histoire introuvable.")
    return story


def _safe_filename(title: str) -> str:
    safe = "".join(c if c.isalnum() or c in " -_" else "" for c in title).strip()
    return safe[:80] or "histoire"


@router.get("/{story_id}/export/html")
def export_story_html(story_id: int, db: Session = Depends(get_db)):
    story = _get_story(story_id, db)
    html = export_html(story)
    filename = f"{_safe_filename(story.title)}.html"
    return Response(
        content=html,
        media_type="text/html; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{story_id}/export/epub")
def export_story_epub(story_id: int, db: Session = Depends(get_db)):
    story = _get_story(story_id, db)
    data = export_epub(story)
    filename = f"{_safe_filename(story.title)}.epub"
    return Response(
        content=data,
        media_type="application/epub+zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
