from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
IMAGES_DIR = DATA_DIR / "images"
DB_PATH = DATA_DIR / "storyteller.db"

DATA_DIR.mkdir(parents=True, exist_ok=True)
IMAGES_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = f"sqlite:///{DB_PATH}"

FERNET_KEY_PATH = DATA_DIR / ".fernet_key"

DURATION_TO_PAGES = {
    5: 5,
    10: 8,
    15: 12,
    20: 16,
}

IMAGE_STYLE_PROMPT = (
    "Style: illustration enfantine chaleureuse, couleurs douces et vives, "
    "aquarelle numérique, traits arrondis et amicaux, adapté aux jeunes enfants. "
    "Pas de texte dans l'image. Pas de contenu effrayant."
)
