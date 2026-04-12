from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..encryption import encrypt, decrypt
from ..models import AppSettings
from ..schemas import SettingsOut, SettingsUpdate

router = APIRouter(prefix="/settings", tags=["settings"])


def _get_or_create(db: Session) -> AppSettings:
    settings = db.query(AppSettings).first()
    if not settings:
        settings = AppSettings(id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


@router.get("/", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    s = _get_or_create(db)
    return SettingsOut(
        llm_provider=s.llm_provider,
        gemini_api_key_set=bool(s.gemini_api_key),
        gemini_text_model=s.gemini_text_model,
        anthropic_api_key_set=bool(s.anthropic_api_key),
        anthropic_model=s.anthropic_model,
    )


@router.put("/", response_model=SettingsOut)
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)):
    s = _get_or_create(db)
    if payload.llm_provider is not None:
        s.llm_provider = payload.llm_provider
    if payload.gemini_api_key is not None:
        s.gemini_api_key = encrypt(payload.gemini_api_key)
    if payload.gemini_text_model is not None:
        s.gemini_text_model = payload.gemini_text_model
    if payload.anthropic_api_key is not None:
        s.anthropic_api_key = encrypt(payload.anthropic_api_key)
    if payload.anthropic_model is not None:
        s.anthropic_model = payload.anthropic_model
    db.commit()
    db.refresh(s)
    return SettingsOut(
        llm_provider=s.llm_provider,
        gemini_api_key_set=bool(s.gemini_api_key),
        gemini_text_model=s.gemini_text_model,
        anthropic_api_key_set=bool(s.anthropic_api_key),
        anthropic_model=s.anthropic_model,
    )


@router.post("/test-connection")
def test_connection(db: Session = Depends(get_db)):
    """Quick connectivity test for the configured provider."""
    s = _get_or_create(db)
    provider = s.llm_provider

    if provider == "gemini":
        api_key = decrypt(s.gemini_api_key)
        if not api_key:
            return {"ok": False, "message": "Clé API Gemini non configurée."}
        try:
            from google import genai
            client = genai.Client(api_key=api_key)
            client.models.list()
            return {"ok": True, "message": "Connexion Gemini réussie."}
        except Exception as e:
            return {"ok": False, "message": f"Erreur Gemini : {e}"}
    else:
        api_key = decrypt(s.anthropic_api_key)
        if not api_key:
            return {"ok": False, "message": "Clé API Anthropic non configurée."}
        try:
            import anthropic
            client = anthropic.Anthropic(api_key=api_key)
            client.messages.create(
                model=s.anthropic_model,
                max_tokens=10,
                messages=[{"role": "user", "content": "Dis juste 'ok'."}],
            )
            return {"ok": True, "message": "Connexion Anthropic réussie."}
        except Exception as e:
            return {"ok": False, "message": f"Erreur Anthropic : {e}"}
