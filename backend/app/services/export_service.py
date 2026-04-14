"""Export stories as EPUB or standalone HTML."""

import base64
import io
from pathlib import Path

from ebooklib import epub

from ..config import IMAGES_DIR


def _load_image_b64(image_path: str) -> tuple[str, str]:
    """Return (media_type, base64_data) for an image, or empty strings."""
    if not image_path:
        return "", ""
    full_path = IMAGES_DIR / image_path
    if not full_path.is_file():
        return "", ""
    ext = full_path.suffix.lower()
    media_map = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
    media_type = media_map.get(ext, "image/png")
    return media_type, base64.b64encode(full_path.read_bytes()).decode()


# ──────────────────── HTML ────────────────────


_HTML_TEMPLATE = """\
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root {{ --primary: #6c3fa0; --bg: #faf7f2; --text: #2d1b4e; }}
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  body {{ font-family: 'Georgia', 'Times New Roman', serif; background: var(--bg); color: var(--text); }}
  .cover {{ text-align: center; padding: 60px 20px; background: linear-gradient(135deg, #e8dff5 0%, #fce4ec 100%); }}
  .cover h1 {{ font-size: 2.4em; color: var(--primary); margin-bottom: 12px; }}
  .cover .meta {{ font-size: 0.95em; opacity: 0.6; }}
  .page {{ max-width: 800px; margin: 40px auto; padding: 0 20px; page-break-inside: avoid; }}
  .page .page-num {{ display: inline-block; background: var(--primary); color: #fff; padding: 4px 14px;
    border-radius: 999px; font-size: 0.8em; font-weight: bold; margin-bottom: 16px; }}
  .page img {{ width: 100%; max-height: 500px; object-fit: contain; border-radius: 16px;
    box-shadow: 0 8px 30px rgba(0,0,0,0.12); margin-bottom: 20px; }}
  .page .text {{ font-size: 1.15em; line-height: 1.8; white-space: pre-line; }}
  .separator {{ text-align: center; margin: 40px 0; font-size: 1.6em; opacity: 0.25; }}
  @media print {{
    .page {{ page-break-after: always; }}
    .separator {{ display: none; }}
  }}
</style>
</head>
<body>
<div class="cover">
  <h1>{title}</h1>
  <div class="meta">Pour {child_name}, {child_age} ans &middot; {theme}</div>
</div>
{pages_html}
</body>
</html>"""

_PAGE_HTML = """\
<div class="page">
  <span class="page-num">Page {num}</span>
  {img_tag}
  <div class="text">{text}</div>
</div>
<div class="separator">&bull; &bull; &bull;</div>"""


def story_to_html(story) -> str:
    """Generate a self-contained HTML string for a story with embedded images."""
    pages_parts: list[str] = []
    for page in story.pages:
        media_type, b64 = _load_image_b64(page.image_path)
        if b64:
            img_tag = f'<img src="data:{media_type};base64,{b64}" alt="Page {page.page_number}">'
        else:
            img_tag = ""
        text = (page.text_content or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        pages_parts.append(
            _PAGE_HTML.format(num=page.page_number, img_tag=img_tag, text=text)
        )

    return _HTML_TEMPLATE.format(
        title=_esc(story.title),
        child_name=_esc(story.child_name),
        child_age=story.child_age,
        theme=_esc(story.theme),
        pages_html="\n".join(pages_parts),
    )


def _esc(s: str) -> str:
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ──────────────────── EPUB ────────────────────

_EPUB_PAGE_TEMPLATE = """\
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Page {num}</title>
<style>
  body {{ font-family: Georgia, serif; color: #2d1b4e; padding: 1em; }}
  .img-wrap {{ text-align: center; margin-bottom: 1.2em; }}
  .img-wrap img {{ max-width: 100%; border-radius: 12px; }}
  .text {{ font-size: 1.1em; line-height: 1.8; white-space: pre-line; }}
</style>
</head>
<body>
<h2>Page {num}</h2>
<div class="img-wrap">{img_tag}</div>
<div class="text">{text}</div>
</body>
</html>"""

_EPUB_COVER_TEMPLATE = """\
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>{title}</title>
<style>
  body {{ font-family: Georgia, serif; text-align: center; padding: 2em; color: #6c3fa0; }}
  h1 {{ font-size: 2em; margin-bottom: 0.5em; }}
  .meta {{ opacity: 0.6; font-size: 0.95em; }}
</style>
</head>
<body>
<h1>{title}</h1>
<p class="meta">Pour {child_name}, {child_age} ans</p>
<p class="meta">{theme}</p>
</body>
</html>"""


def story_to_epub(story) -> bytes:
    """Generate an EPUB file (bytes) for a story."""
    book = epub.EpubBook()
    book.set_identifier(f"mystoryteller-{story.id}")
    book.set_title(story.title)
    book.set_language("fr")
    book.add_author(story.child_name)

    style = epub.EpubItem(
        uid="style",
        file_name="style/main.css",
        media_type="text/css",
        content=b"body { font-family: Georgia, serif; color: #2d1b4e; }"
    )
    book.add_item(style)

    cover_chapter = epub.EpubHtml(title="Couverture", file_name="cover.xhtml", lang="fr")
    cover_chapter.content = _EPUB_COVER_TEMPLATE.format(
        title=_esc(story.title),
        child_name=_esc(story.child_name),
        child_age=story.child_age,
        theme=_esc(story.theme),
    ).encode("utf-8")
    cover_chapter.add_item(style)
    book.add_item(cover_chapter)

    chapters = [cover_chapter]
    spine = ["nav", cover_chapter]

    for page in story.pages:
        img_tag = ""
        if page.image_path:
            full_path = IMAGES_DIR / page.image_path
            if full_path.is_file():
                ext = full_path.suffix.lower()
                media_map = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
                media_type = media_map.get(ext, "image/png")
                img_filename = f"images/page_{page.page_number}{ext}"

                img_item = epub.EpubImage()
                img_item.file_name = img_filename
                img_item.media_type = media_type
                img_item.content = full_path.read_bytes()
                book.add_item(img_item)

                img_tag = f'<img src="{img_filename}" alt="Page {page.page_number}"/>'

        text = _esc(page.text_content or "")
        chapter = epub.EpubHtml(
            title=f"Page {page.page_number}",
            file_name=f"page_{page.page_number}.xhtml",
            lang="fr",
        )
        chapter.content = _EPUB_PAGE_TEMPLATE.format(
            num=page.page_number,
            img_tag=img_tag,
            text=text,
        ).encode("utf-8")
        chapter.add_item(style)
        book.add_item(chapter)
        chapters.append(chapter)
        spine.append(chapter)

    book.toc = chapters
    book.spine = spine
    book.add_item(epub.EpubNcx())
    book.add_item(epub.EpubNav())

    buf = io.BytesIO()
    epub.write_epub(buf, book, {})
    return buf.getvalue()
