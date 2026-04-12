import json
import logging

import anthropic

logger = logging.getLogger(__name__)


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
    """Generate a structured story via Anthropic Claude. Returns dict with title + pages."""
    client = anthropic.Anthropic(api_key=api_key)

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

    message = client.messages.create(
        model=model,
        max_tokens=16384,
        system=system_prompt,
        messages=[
            {
                "role": "user",
                "content": (
                    f"Raconte-moi une merveilleuse histoire pour enfant sur le thème « {theme} », "
                    f"pour un enfant de {child_age} ans. "
                    f"L'histoire doit avoir exactement {num_pages} pages, "
                    "avec un vrai arc narratif, des dialogues et des rebondissements. "
                    "Réponds uniquement en JSON."
                ),
            }
        ],
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()

    return json.loads(raw)
