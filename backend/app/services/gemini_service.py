import json
import logging
import re
import time

from google import genai
from google.genai import types
from google.genai.errors import ClientError

logger = logging.getLogger(__name__)

MAX_RETRIES = 5
DEFAULT_RETRY_DELAY = 20


def _build_client(api_key: str) -> genai.Client:
    return genai.Client(api_key=api_key)


def _extract_retry_delay(error_message: str) -> float:
    """Parse 'Please retry in Xs' from error message."""
    match = re.search(r"retry in ([\d.]+)s", str(error_message))
    if match:
        return float(match.group(1)) + 2
    return DEFAULT_RETRY_DELAY


def generate_story_text(
    api_key: str,
    model: str,
    child_name: str,
    child_age: int,
    child_gender: str,
    theme: str,
    num_pages: int,
    custom_theme_details: str = "",
) -> dict:
    """Generate a structured story via Gemini text model. Returns dict with title + pages."""
    client = _build_client(api_key)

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
        "- Pour chaque page, fournis aussi un prompt en anglais pour générer une illustration. "
        "Le prompt d'illustration doit décrire visuellement la scène (personnages, décor, "
        "actions, ambiance, éclairage) SANS texte.\n"
        "- Réponds UNIQUEMENT avec du JSON valide, sans commentaire ni markdown.\n\n"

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

    response = client.models.generate_content(
        model=model,
        contents=[system_prompt],
        config=types.GenerateContentConfig(
            temperature=0.9,
            max_output_tokens=16384,
            response_mime_type="application/json",
        ),
    )

    raw = response.text.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()

    return json.loads(raw)


def generate_image(api_key: str, prompt: str) -> bytes | None:
    """Generate an image with automatic retry on rate-limit (429)."""
    client = _build_client(api_key)

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            response = client.models.generate_content(
                model="gemini-2.5-flash-image",
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_modalities=["IMAGE", "TEXT"],
                ),
            )

            if response.candidates:
                for part in response.candidates[0].content.parts:
                    if part.inline_data is not None:
                        return part.inline_data.data

            logger.warning("No image data in response for prompt: %s", prompt[:80])
            return None

        except ClientError as e:
            if e.code == 429 and attempt < MAX_RETRIES:
                delay = _extract_retry_delay(str(e))
                logger.info(
                    "Rate limited on image gen (attempt %d/%d), waiting %.0fs...",
                    attempt, MAX_RETRIES, delay,
                )
                time.sleep(delay)
                continue
            raise

    return None
