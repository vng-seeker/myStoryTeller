"""Generate story text via a local Ollama instance using its streaming API."""

import json
import logging
import re
import time
from typing import Callable

import httpx

logger = logging.getLogger(__name__)


def _repair_truncated_json(raw: str) -> dict | None:
    """Try to salvage a truncated JSON story by extracting complete pages.

    When the model hits its token limit, the JSON is often cut mid-string.
    We try several strategies:
    1. Close unclosed strings/arrays/objects progressively.
    2. Extract complete page objects with regex as a fallback.
    """
    # Strategy 1: trim back to last complete page and close the structure
    last_closing_brace = raw.rfind("}")
    if last_closing_brace == -1:
        return None

    for end_pos in range(last_closing_brace + 1, max(last_closing_brace - 500, 0), -1):
        candidate = raw[:end_pos]
        # Count open brackets/braces to figure out what to close
        opens = candidate.count("[") - candidate.count("]")
        openb = candidate.count("{") - candidate.count("}")
        suffix = "]" * max(opens, 0) + "}" * max(openb, 0)
        try:
            result = json.loads(candidate + suffix)
            if isinstance(result, dict) and "pages" in result:
                pages = result["pages"]
                if isinstance(pages, list) and len(pages) >= 1:
                    logger.info(
                        "JSON repair strategy 1 succeeded: %d pages recovered",
                        len(pages),
                    )
                    return result
        except json.JSONDecodeError:
            continue

    # Strategy 2: regex extraction of complete page objects
    title_match = re.search(r'"title"\s*:\s*"([^"]*)"', raw)
    title = title_match.group(1) if title_match else "Histoire"

    page_pattern = re.compile(
        r'\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*'
        r'"image_prompt"\s*:\s*"((?:[^"\\]|\\.)*)"\s*\}',
        re.DOTALL,
    )
    pages = []
    for m in page_pattern.finditer(raw):
        pages.append({
            "text": m.group(1).replace('\\"', '"').replace("\\n", "\n"),
            "image_prompt": m.group(2).replace('\\"', '"'),
        })

    if pages:
        logger.info(
            "JSON repair strategy 2 (regex) succeeded: %d pages recovered",
            len(pages),
        )
        return {"title": title, "pages": pages}

    return None

DEFAULT_OLLAMA_URL = "http://host.docker.internal:11434"


def _build_prompt(
    child_age: int,
    child_gender: str,
    theme: str,
    num_pages: int,
    custom_theme_details: str,
) -> tuple[str, str]:
    """Return (system_prompt, user_message) for story generation."""
    theme_block = f"- Le thème de l'histoire est : « {theme} ».\n"
    if custom_theme_details:
        theme_block += (
            "- DÉTAILS DU THÈME PERSONNALISÉ (tu DOIS intégrer tous ces éléments dans l'histoire) :\n"
            f"{custom_theme_details}\n"
        )

    system_prompt = (
        "Tu es un conteur pour enfants exceptionnel, dans la tradition des grands auteurs "
        "comme Claude Ponti, Roald Dahl ou les frères Grimm (version douce). "
        "Tu écris en français de magnifiques histoires qui captivent les enfants.\n\n"

        "TON STYLE D'ÉCRITURE :\n"
        "- Raconte une VRAIE HISTOIRE avec un début, un milieu et une fin\n"
        "- Utilise un style narratif vivant : « Il était une fois... », « Soudain... », « Alors... »\n"
        "- Inclus des DIALOGUES entre les personnages (avec des guillemets « »)\n"
        "- Crée des ÉMOTIONS : surprise, joie, peur légère, émerveillement, rire\n"
        "- Développe un ARC NARRATIF : un héros, un problème/quête, des obstacles, une résolution\n"
        "- Utilise des descriptions SENSORIELLES : bruits, couleurs, odeurs, textures\n"
        "- Ajoute des REBONDISSEMENTS et du SUSPENSE adapté à l'âge\n"
        "- Utilise des répétitions et des refrains que l'enfant peut mémoriser\n"
        "- Le texte doit donner envie d'être LU À VOIX HAUTE avec expressivité\n\n"

        "CE QU'IL NE FAUT PAS FAIRE :\n"
        "- NE PAS écrire des descriptions d'images ou des légendes\n"
        "- NE PAS écrire « Un petit garçon se promène dans la forêt. Il voit un arbre. » "
        "(c'est trop descriptif et ennuyeux)\n"
        "- NE PAS faire de simples listes d'actions\n"
        "- NE PAS utiliser le prénom de l'enfant dans l'histoire\n\n"

        "EXEMPLE de BON texte pour une page :\n"
        "« Ce matin-là, quand le petit hérisson ouvrit les yeux, quelque chose avait changé. "
        "Les feuilles de son arbre préféré brillaient d'une lumière dorée qu'il n'avait jamais vue. "
        "« Oh ! » murmura-t-il en se frottant les yeux. « Est-ce que je rêve encore ? » "
        "Mais non, il ne rêvait pas. Et ce n'était que le début de la plus extraordinaire des journées. »\n\n"

        "CONSIGNES TECHNIQUES :\n"
        f"- L'histoire est pour un enfant de {child_age} ans ({child_gender}). "
        f"Adapte le vocabulaire et la complexité.\n"
        f"{theme_block}"
        f"- L'histoire doit comporter exactement {num_pages} pages.\n"
        f"- Chaque page doit contenir un VRAI PARAGRAPHE NARRATIF de 4 à 8 phrases "
        f"(environ 50-100 mots par page).\n"
        "- IMPORTANT : Sois CONCIS. Chaque page fait MAXIMUM 100 mots. "
        f"Le JSON total doit faire moins de {num_pages * 600} caractères.\n"
        "- NE RÉPÈTE PAS les mêmes mots ou expressions. Varie ton vocabulaire.\n"
        "- Les noms de personnages et de lieux doivent être COURTS et SIMPLES "
        "(1 à 3 mots maximum, pas de noms composés à rallonge).\n"
        "- Pour chaque page, fournis aussi un prompt en anglais pour générer une illustration. "
        "Le prompt d'illustration doit faire MAXIMUM 30 mots et décrire visuellement la scène.\n"
        "- Réponds UNIQUEMENT avec du JSON valide, sans commentaire ni markdown.\n"
        "- CRITIQUE : Ta réponse JSON doit être COMPLÈTE. Ne t'arrête pas au milieu.\n\n"

        'Format attendu :\n'
        '{\n'
        '  "title": "Titre accrocheur de l\'histoire",\n'
        '  "pages": [\n'
        '    {\n'
        '      "text": "Paragraphe narratif vivant avec dialogues...",\n'
        '      "image_prompt": "A warm watercolor illustration of a little hedgehog looking up '
        'in wonder at golden glowing leaves on a tall oak tree, morning light, forest setting, '
        'soft warm colors, children book style"\n'
        '    }\n'
        '  ]\n'
        '}'
    )

    user_message = (
        f"Raconte-moi une merveilleuse histoire pour enfant sur le thème « {theme} », "
        f"pour un enfant de {child_age} ans. "
        f"L'histoire doit avoir exactement {num_pages} pages, "
        "avec un vrai arc narratif, des dialogues et des rebondissements. "
        "Réponds uniquement en JSON."
    )

    return system_prompt, user_message


MAX_RETRIES = 2


def _stream_ollama(
    url: str,
    payload: dict,
    on_progress: Callable[[int, int], None] | None,
) -> tuple[str, int, int, float]:
    """Execute one streaming call to Ollama. Returns (raw_text, content_tokens, thinking_tokens, elapsed)."""
    t0 = time.monotonic()
    chunks: list[str] = []
    token_count = 0
    last_progress = t0

    with httpx.stream(
        "POST",
        f"{url}/api/chat",
        json=payload,
        timeout=httpx.Timeout(connect=30.0, read=600.0, write=30.0, pool=30.0),
    ) as response:
        response.raise_for_status()
        logger.info("Ollama stream connected, waiting for tokens...")
        first_token_time = None
        thinking_tokens = 0
        for line in response.iter_lines():
            if not line:
                continue
            try:
                chunk = json.loads(line)
            except json.JSONDecodeError:
                logger.warning("Ollama: unparseable chunk: %s", line[:200])
                continue

            msg = chunk.get("message", {})
            content = msg.get("content", "")
            thinking = msg.get("thinking", "")

            if thinking:
                thinking_tokens += 1

            if content:
                chunks.append(content)
                token_count += 1
                if first_token_time is None:
                    first_token_time = time.monotonic()
                    logger.info(
                        "Ollama first content token after %.1fs (thinking_tokens=%d)",
                        first_token_time - t0, thinking_tokens,
                    )

            now = time.monotonic()
            if on_progress and (now - last_progress) >= 2.0:
                on_progress(token_count, thinking_tokens)
                last_progress = now

            if chunk.get("done"):
                break

    elapsed = time.monotonic() - t0
    raw = "".join(chunks).strip()
    logger.info(
        "Ollama finished: %d content tokens + %d thinking tokens in %.1fs (%.1f tok/s), response=%d chars",
        token_count, thinking_tokens, elapsed,
        token_count / elapsed if elapsed else 0, len(raw),
    )
    return raw, token_count, thinking_tokens, elapsed


def generate_story_text(
    base_url: str,
    model: str,
    child_name: str,
    child_age: int,
    child_gender: str,
    theme: str,
    num_pages: int,
    custom_theme_details: str = "",
    on_progress: Callable[[int, int], None] | None = None,
) -> dict:
    """Stream tokens from Ollama, reassemble, and return the parsed JSON story.

    Retries up to MAX_RETRIES times if the model returns an empty or
    unparseable response (common with thinking-heavy models).

    *on_progress* is called periodically with (content_tokens, thinking_tokens).
    """
    system_prompt, user_message = _build_prompt(
        child_age, child_gender, theme, num_pages, custom_theme_details,
    )

    url = base_url.rstrip("/")
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        "stream": True,
        "think": False,
        "format": "json",
        "options": {
            "temperature": 0.7,
            "num_predict": 8192,
            "repeat_penalty": 1.3,
        },
    }

    last_error: Exception | None = None

    for attempt in range(1, MAX_RETRIES + 1):
        logger.info(
            "Ollama request (attempt %d/%d): url=%s model=%s theme=%s pages=%d",
            attempt, MAX_RETRIES, url, model, theme, num_pages,
        )

        raw, token_count, thinking_tokens, elapsed = _stream_ollama(
            url, payload, on_progress,
        )

        if raw.startswith("```"):
            raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()

        if len(raw) < 20:
            logger.warning(
                "Ollama attempt %d: response too short (%d chars / %d content tokens). %s",
                attempt, len(raw), token_count,
                "Retrying…" if attempt < MAX_RETRIES else "Giving up.",
            )
            last_error = ValueError(
                f"Ollama n'a renvoyé que {len(raw)} caractères "
                f"({token_count} content tokens, {thinking_tokens} thinking tokens)"
            )
            if attempt < MAX_RETRIES:
                if on_progress:
                    on_progress(-1, 0)
            continue

        try:
            result = json.loads(raw)
        except json.JSONDecodeError:
            logger.warning(
                "Ollama attempt %d: invalid JSON (%d chars). Attempting repair… First 500 chars: %s",
                attempt, len(raw), raw[:500],
            )
            repaired = _repair_truncated_json(raw)
            if repaired:
                logger.info("JSON repair succeeded – continuing with recovered story")
                return repaired
            logger.warning(
                "JSON repair failed (attempt %d). Last 200 chars: %s",
                attempt, raw[-200:],
            )
            last_error = ValueError(f"Ollama a renvoyé du JSON invalide ({len(raw)} chars)")
            if attempt < MAX_RETRIES:
                if on_progress:
                    on_progress(-1, 0)
            continue

        pages = result.get("pages", [])
        if not pages:
            logger.warning(
                "Ollama attempt %d: JSON parsed but 0 pages. %s",
                attempt,
                "Retrying…" if attempt < MAX_RETRIES else "Giving up.",
            )
            last_error = ValueError("Ollama a renvoyé une histoire sans pages")
            if attempt < MAX_RETRIES:
                if on_progress:
                    on_progress(-1, 0)
            continue

        logger.info(
            "Ollama attempt %d succeeded: '%s' with %d pages",
            attempt, result.get("title", "?"), len(pages),
        )
        return result

    raise last_error or ValueError("Ollama generation failed after all retries")


def list_models(base_url: str) -> list[str]:
    """Fetch the list of locally available models from Ollama."""
    url = base_url.rstrip("/")
    try:
        response = httpx.get(f"{url}/api/tags", timeout=10.0)
        response.raise_for_status()
        models = response.json().get("models", [])
        return [m["name"] for m in models]
    except Exception:
        logger.exception("Failed to list Ollama models at %s", url)
        return []
