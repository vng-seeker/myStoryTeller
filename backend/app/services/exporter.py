"""Export stories as standalone HTML or EPUB files."""

import base64
import mimetypes
from io import BytesIO
from pathlib import Path

from ebooklib import epub

from ..config import IMAGES_DIR


def _read_image_b64(image_path: str) -> tuple[str, str]:
    """Return (data-URI, mime_type) for an image on disk."""
    full = IMAGES_DIR / image_path
    if not full.is_file():
        return "", ""
    mime = mimetypes.guess_type(str(full))[0] or "image/png"
    data = full.read_bytes()
    b64 = base64.b64encode(data).decode()
    return f"data:{mime};base64,{b64}", mime


def _read_image_bytes(image_path: str) -> tuple[bytes, str]:
    full = IMAGES_DIR / image_path
    if not full.is_file():
        return b"", ""
    mime = mimetypes.guess_type(str(full))[0] or "image/png"
    return full.read_bytes(), mime


# ---------------------------------------------------------------------------
# HTML standalone
# ---------------------------------------------------------------------------

_HTML_TEMPLATE = """\
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root {{
    --primary: #7C3AED;
    --bg: #FFF8F0;
    --text: #1e1b4b;
  }}
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  body {{
    font-family: 'Georgia', 'Times New Roman', serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.7;
  }}
  .cover {{
    text-align: center;
    padding: 3rem 1.5rem 2rem;
  }}
  .cover h1 {{
    font-size: 2rem;
    color: var(--primary);
    margin-bottom: .5rem;
  }}
  .cover .meta {{
    font-size: .9rem;
    opacity: .6;
  }}
  .page {{
    max-width: 700px;
    margin: 2rem auto;
    padding: 0 1.5rem;
    page-break-inside: avoid;
  }}
  .page img {{
    width: 100%;
    border-radius: 1rem;
    box-shadow: 0 4px 24px rgba(0,0,0,.1);
    margin-bottom: 1.2rem;
  }}
  .page .page-num {{
    text-align: center;
    font-size: .75rem;
    opacity: .35;
    margin-bottom: .5rem;
  }}
  .page .text {{
    font-size: 1.15rem;
    white-space: pre-line;
  }}
  .separator {{
    text-align: center;
    margin: 2rem 0;
    opacity: .2;
    font-size: 1.5rem;
  }}
  @media (prefers-color-scheme: dark) {{
    :root {{ --bg: #0a0118; --text: #e8e0f0; }}
    .page img {{ box-shadow: 0 4px 24px rgba(0,0,0,.4); }}
  }}
</style>
</head>
<body>
<div class="cover">
  <h1>{title}</h1>
  <p class="meta">Pour {child_name}, {child_age} ans &mdash; {theme}</p>
</div>
{pages_html}
</body>
</html>
"""

_PAGE_HTML = """\
<div class="page">
  <div class="page-num">Page {page_number}</div>
  {img_tag}
  <div class="text">{text}</div>
</div>
<div class="separator">&bull; &bull; &bull;</div>
"""


def export_html(story) -> str:
    pages_parts: list[str] = []
    for p in story.pages:
        img_tag = ""
        if p.image_path:
            data_uri, _ = _read_image_b64(p.image_path)
            if data_uri:
                img_tag = f'<img src="{data_uri}" alt="Page {p.page_number}">'
        pages_parts.append(
            _PAGE_HTML.format(
                page_number=p.page_number,
                img_tag=img_tag,
                text=_escape(p.text_content),
            )
        )

    return _HTML_TEMPLATE.format(
        title=_escape(story.title),
        child_name=_escape(story.child_name),
        child_age=story.child_age,
        theme=_escape(story.theme),
        pages_html="\n".join(pages_parts),
    )


def _escape(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ---------------------------------------------------------------------------
# EPUB
# ---------------------------------------------------------------------------

_EPUB_PAGE_HTML = """\
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Page {page_number}</title>
<style>
  body {{ font-family: Georgia, serif; line-height: 1.7; color: #1e1b4b; text-align: center; }}
  img {{ max-width: 100%; border-radius: 8px; }}
  .text {{ text-align: left; margin-top: 1em; font-size: 1.1em; white-space: pre-line; }}
</style>
</head>
<body>
{img_tag}
<div class="text">{text}</div>
</body>
</html>
"""

_EPUB_COVER_HTML = """\
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>{title}</title>
<style>
  body {{ font-family: Georgia, serif; text-align: center; padding: 2em 1em; color: #1e1b4b; }}
  h1 {{ color: #7C3AED; font-size: 2em; margin-bottom: .3em; }}
  .meta {{ opacity: .6; font-size: .9em; }}
</style>
</head>
<body>
<h1>{title}</h1>
<p class="meta">Pour {child_name}, {child_age} ans &mdash; {theme}</p>
</body>
</html>
"""


def export_epub(story) -> bytes:
    book = epub.EpubBook()
    book.set_identifier(f"mystoryteller-{story.id}")
    book.set_title(story.title)
    book.set_language("fr")
    book.add_author(story.child_name)

    cover_chapter = epub.EpubHtml(
        title="Couverture", file_name="cover.xhtml", lang="fr"
    )
    cover_chapter.content = _EPUB_COVER_HTML.format(
        title=_escape(story.title),
        child_name=_escape(story.child_name),
        child_age=story.child_age,
        theme=_escape(story.theme),
    )
    book.add_item(cover_chapter)

    chapters = [cover_chapter]
    image_items = []

    if story.pages and story.pages[0].image_path:
        cover_bytes, cover_mime = _read_image_bytes(story.pages[0].image_path)
        if cover_bytes:
            ext = Path(story.pages[0].image_path).suffix or ".png"
            book.set_cover(f"cover{ext}", cover_bytes)

    for p in story.pages:
        img_tag = ""
        if p.image_path:
            img_data, mime = _read_image_bytes(p.image_path)
            if img_data:
                img_filename = f"images/page_{p.page_number}{Path(p.image_path).suffix or '.png'}"
                img_item = epub.EpubImage()
                img_item.file_name = img_filename
                img_item.media_type = mime
                img_item.content = img_data
                book.add_item(img_item)
                image_items.append(img_item)
                img_tag = f'<img src="{img_filename}" alt="Page {p.page_number}"/>'

        chapter = epub.EpubHtml(
            title=f"Page {p.page_number}",
            file_name=f"page_{p.page_number}.xhtml",
            lang="fr",
        )
        chapter.content = _EPUB_PAGE_HTML.format(
            page_number=p.page_number,
            img_tag=img_tag,
            text=_escape(p.text_content),
        )
        book.add_item(chapter)
        chapters.append(chapter)

    book.toc = chapters
    book.add_item(epub.EpubNcx())
    book.add_item(epub.EpubNav())
    book.spine = ["nav"] + chapters

    buf = BytesIO()
    epub.write_epub(buf, book, {})
    return buf.getvalue()
