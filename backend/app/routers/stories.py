import asyncio
import io
import json
import zipfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import StreamingResponse, HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..config import IMAGES_DIR
from ..database import get_db
from ..encryption import decrypt
from ..models import AppSettings, Story, StoryPage
from ..schemas import (
    RegenerateImageRequest,
    StorySummary,
    StoryOut,
    StoryPageOut,
    StoryPageUpdate,
)
from ..services import image_generator
from ..services.export_service import story_to_html, story_to_epub

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_IMPORT_SIZE = 200 * 1024 * 1024  # 200 MB

router = APIRouter(prefix="/stories", tags=["stories"])


@router.get("/", response_model=list[StorySummary])
def list_stories(
    limit: int = 50,
    offset: int = 0,
    theme: str | None = None,
    db: Session = Depends(get_db),
):
    limit = min(limit, 100)
    q = db.query(Story).order_by(Story.created_at.desc())
    if theme:
        q = q.filter(Story.theme == theme)
    stories = q.offset(offset).limit(limit).all()

    result = []
    for s in stories:
        cover = ""
        if s.pages:
            cover = s.pages[0].image_path
        result.append(
            StorySummary(
                id=s.id,
                title=s.title,
                child_name=s.child_name,
                child_age=s.child_age,
                theme=s.theme,
                duration_minutes=s.duration_minutes,
                status=s.status,
                created_at=s.created_at,
                cover_image=cover,
            )
        )
    return result


@router.get("/{story_id}", response_model=StoryOut)
def get_story(story_id: int, db: Session = Depends(get_db)):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Histoire introuvable.")
    return story


@router.delete("/{story_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_story(story_id: int, db: Session = Depends(get_db)):
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Histoire introuvable.")
    image_generator.delete_story_images(story_id)
    db.delete(story)
    db.commit()


@router.patch("/{story_id}/pages/{page_id}", response_model=StoryPageOut)
def update_page(
    story_id: int,
    page_id: int,
    payload: StoryPageUpdate,
    db: Session = Depends(get_db),
):
    page = (
        db.query(StoryPage)
        .filter(StoryPage.id == page_id, StoryPage.story_id == story_id)
        .first()
    )
    if not page:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page introuvable.")
    if payload.text_content is not None:
        page.text_content = payload.text_content
    if payload.image_prompt is not None:
        page.image_prompt = payload.image_prompt
    db.commit()
    db.refresh(page)
    return page


@router.delete(
    "/{story_id}/pages/{page_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_page(story_id: int, page_id: int, db: Session = Depends(get_db)):
    page = (
        db.query(StoryPage)
        .filter(StoryPage.id == page_id, StoryPage.story_id == story_id)
        .first()
    )
    if not page:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page introuvable.")
    db.delete(page)
    db.commit()
    remaining = (
        db.query(StoryPage)
        .filter(StoryPage.story_id == story_id)
        .order_by(StoryPage.page_number)
        .all()
    )
    for idx, p in enumerate(remaining):
        p.page_number = idx + 1
    db.commit()


@router.post(
    "/{story_id}/pages/{page_id}/regenerate-image",
    response_model=StoryPageOut,
)
async def regenerate_image(
    story_id: int,
    page_id: int,
    payload: RegenerateImageRequest,
    db: Session = Depends(get_db),
):
    page = (
        db.query(StoryPage)
        .filter(StoryPage.id == page_id, StoryPage.story_id == story_id)
        .first()
    )
    if not page:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page introuvable.")

    settings = db.query(AppSettings).first()
    if not settings:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Configuration manquante.",
        )

    img_provider = getattr(settings, "image_provider", "gemini") or "gemini"
    comfyui_url = getattr(settings, "comfyui_url", "") or ""
    api_key = ""

    if img_provider == "gemini":
        if not settings.gemini_api_key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Clé API Gemini requise pour les illustrations.",
            )
        api_key = decrypt(settings.gemini_api_key)

    prompt = payload.image_prompt or page.image_prompt
    if payload.image_prompt:
        page.image_prompt = payload.image_prompt

    new_path = await asyncio.to_thread(
        image_generator.regenerate_page_image,
        story_id,
        page.page_number,
        prompt,
        image_provider=img_provider,
        api_key=api_key,
        comfyui_url=comfyui_url,
    )
    if not new_path:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="La régénération de l'image a échoué.",
        )

    page.image_path = new_path
    db.commit()
    db.refresh(page)
    return page


# ──────────────────── Export / Import ────────────────────


def _serialize_story(story: Story) -> tuple[dict, list[tuple[str, Path]]]:
    """Return (story_data_dict, list of (zip_filename, disk_path)) for a story."""
    story_data = {
        "version": 1,
        "title": story.title,
        "child_name": story.child_name,
        "child_age": story.child_age,
        "child_gender": story.child_gender,
        "theme": story.theme,
        "custom_theme_details": story.custom_theme_details or "",
        "duration_minutes": story.duration_minutes,
        "status": story.status,
        "created_at": story.created_at.isoformat() if story.created_at else None,
        "pages": [],
    }

    image_files: list[tuple[str, Path]] = []

    for page in story.pages:
        filename = f"page_{page.page_number}.png" if page.image_path else ""
        story_data["pages"].append({
            "page_number": page.page_number,
            "text_content": page.text_content,
            "image_prompt": page.image_prompt,
            "image_file": filename,
        })
        if page.image_path:
            img_path = IMAGES_DIR / page.image_path
            if img_path.is_file():
                image_files.append((filename, img_path))

    return story_data, image_files


def _safe_dirname(title: str) -> str:
    return "".join(c if c.isalnum() or c in " -_" else "_" for c in title)[:60]


@router.get("/{story_id}/export")
def export_story(
    story_id: int,
    fmt: str = Query("zip", pattern="^(zip|epub|html)$"),
    db: Session = Depends(get_db),
):
    """Export a single story. Query param fmt=zip|epub|html."""
    story = db.query(Story).filter(Story.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Histoire introuvable.")

    safe_name = _safe_dirname(story.title)

    if fmt == "epub":
        epub_bytes = story_to_epub(story)
        return StreamingResponse(
            io.BytesIO(epub_bytes),
            media_type="application/epub+zip",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}.epub"'},
        )

    if fmt == "html":
        html_str = story_to_html(story)
        return StreamingResponse(
            io.BytesIO(html_str.encode("utf-8")),
            media_type="text/html; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}.html"'},
        )

    story_data, image_files = _serialize_story(story)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("story.json", json.dumps(story_data, ensure_ascii=False, indent=2))
        for filename, filepath in image_files:
            zf.write(filepath, f"images/{filename}")
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.histoire.zip"'},
    )


class _ExportSelectionRequest(BaseModel):
    story_ids: list[int] = Field(..., min_length=1, max_length=200)
    fmt: str = Field("zip", pattern="^(zip|epub)$")


@router.post("/export-selection")
def export_selection(
    payload: _ExportSelectionRequest,
    db: Session = Depends(get_db),
):
    """Export selected stories as a single ZIP. Each story exported in requested format."""
    stories = (
        db.query(Story)
        .filter(Story.id.in_(payload.story_ids))
        .order_by(Story.created_at.desc())
        .all()
    )
    if not stories:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Aucune histoire trouvée.")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for idx, story in enumerate(stories):
            folder = f"{idx + 1:03d}_{_safe_dirname(story.title)}"
            if payload.fmt == "epub":
                epub_bytes = story_to_epub(story)
                zf.writestr(f"{folder}.epub", epub_bytes)
            else:
                story_data, image_files = _serialize_story(story)
                zf.writestr(
                    f"{folder}/story.json",
                    json.dumps(story_data, ensure_ascii=False, indent=2),
                )
                for filename, filepath in image_files:
                    zf.write(filepath, f"{folder}/images/{filename}")
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="histoires-selection.zip"'},
    )


@router.get("/export-all/zip")
def export_all_stories(
    fmt: str = Query("zip", pattern="^(zip|epub)$"),
    db: Session = Depends(get_db),
):
    """Export ALL stories as a single ZIP. Query param fmt=zip|epub."""
    stories = db.query(Story).order_by(Story.created_at.desc()).all()
    if not stories:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Aucune histoire à exporter.")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for idx, story in enumerate(stories):
            folder = f"{idx + 1:03d}_{_safe_dirname(story.title)}"
            if fmt == "epub":
                epub_bytes = story_to_epub(story)
                zf.writestr(f"{folder}.epub", epub_bytes)
            else:
                story_data, image_files = _serialize_story(story)
                zf.writestr(
                    f"{folder}/story.json",
                    json.dumps(story_data, ensure_ascii=False, indent=2),
                )
                for filename, filepath in image_files:
                    zf.write(filepath, f"{folder}/images/{filename}")
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="mes-histoires-export.zip"'},
    )


@router.post("/import", response_model=StoryOut)
async def import_story(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Import a story from a ZIP file previously exported."""
    if not file.filename or not file.filename.endswith(".zip"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le fichier doit être un .zip",
        )

    contents = await file.read()
    if len(contents) > MAX_IMPORT_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Fichier trop volumineux (max 200 Mo).",
        )

    try:
        zf = zipfile.ZipFile(io.BytesIO(contents))
    except zipfile.BadZipFile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Archive ZIP invalide.",
        )

    if "story.json" not in zf.namelist():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le ZIP ne contient pas de fichier story.json.",
        )

    try:
        story_data = json.loads(zf.read("story.json"))
    except (json.JSONDecodeError, KeyError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="story.json invalide.",
        )

    story = Story(
        title=story_data.get("title", "Histoire importée"),
        child_name=story_data.get("child_name", "Inconnu"),
        child_age=story_data.get("child_age", 4),
        child_gender=story_data.get("child_gender", "fille"),
        theme=story_data.get("theme", "Importé"),
        custom_theme_details=story_data.get("custom_theme_details", ""),
        duration_minutes=story_data.get("duration_minutes", 10),
        status=story_data.get("status", "complete"),
    )
    db.add(story)
    db.commit()
    db.refresh(story)

    story_img_dir = IMAGES_DIR / str(story.id)
    story_img_dir.mkdir(parents=True, exist_ok=True)

    for page_data in story_data.get("pages", []):
        image_file = page_data.get("image_file", "")
        image_path = ""

        if image_file:
            zip_path = f"images/{image_file}"
            if zip_path in zf.namelist():
                ext = Path(image_file).suffix.lower()
                if ext in ALLOWED_EXTENSIONS:
                    img_bytes = zf.read(zip_path)
                    dest = story_img_dir / image_file
                    dest.write_bytes(img_bytes)
                    image_path = f"{story.id}/{image_file}"

        page = StoryPage(
            story_id=story.id,
            page_number=page_data.get("page_number", 1),
            text_content=page_data.get("text_content", ""),
            image_path=image_path,
            image_prompt=page_data.get("image_prompt", ""),
        )
        db.add(page)

    db.commit()
    db.refresh(story)
    zf.close()

    return story
