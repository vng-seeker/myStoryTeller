from fastapi import APIRouter, Depends
from pydantic import BaseModel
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


def _to_settings_out(s: AppSettings) -> SettingsOut:
    return SettingsOut(
        llm_provider=s.llm_provider,
        gemini_api_key_set=bool(s.gemini_api_key),
        gemini_text_model=s.gemini_text_model,
        anthropic_api_key_set=bool(s.anthropic_api_key),
        anthropic_model=s.anthropic_model,
        ollama_url=s.ollama_url or "http://host.docker.internal:11434",
        ollama_model=s.ollama_model or "qwen3.5:27b",
        image_provider=getattr(s, "image_provider", None) or "gemini",
        comfyui_url=getattr(s, "comfyui_url", None) or "http://host.docker.internal:8188",
    )


@router.get("/", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db)):
    return _to_settings_out(_get_or_create(db))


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
    if payload.ollama_url is not None:
        s.ollama_url = payload.ollama_url
    if payload.ollama_model is not None:
        s.ollama_model = payload.ollama_model
    if payload.image_provider is not None:
        s.image_provider = payload.image_provider
    if payload.comfyui_url is not None:
        s.comfyui_url = payload.comfyui_url
    db.commit()
    db.refresh(s)
    return _to_settings_out(s)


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

    elif provider == "ollama":
        from ..services import ollama_service
        ollama_url = s.ollama_url or "http://host.docker.internal:11434"
        models = ollama_service.list_models(ollama_url)
        if not models:
            return {
                "ok": False,
                "message": f"Impossible de contacter Ollama à {ollama_url}. Vérifiez qu'Ollama est lancé.",
            }
        model_name = s.ollama_model or "qwen3.5:27b"
        found = any(model_name in m for m in models)
        if found:
            return {
                "ok": True,
                "message": f"Connexion Ollama réussie. Modèle « {model_name} » disponible. "
                           f"{len(models)} modèle(s) installé(s).",
            }
        return {
            "ok": True,
            "message": f"Ollama connecté ({len(models)} modèle(s)), mais « {model_name} » "
                       f"non trouvé. Modèles disponibles : {', '.join(models[:10])}",
        }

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


class _ImageTestRequest(BaseModel):
    image_provider: str = "gemini"
    comfyui_url: str = "http://host.docker.internal:8188"


@router.post("/test-image-connection")
def test_image_connection(
    payload: _ImageTestRequest,
    db: Session = Depends(get_db),
):
    """Test connectivity for the given image provider (uses form values, not DB)."""
    if payload.image_provider == "comfyui":
        from ..services import comfyui_service
        ok, msg = comfyui_service.check_connection(payload.comfyui_url)
        return {"ok": ok, "message": msg}

    s = _get_or_create(db)
    api_key = decrypt(s.gemini_api_key)
    if not api_key:
        return {"ok": False, "message": "Clé API Gemini non configurée."}
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        client.models.list()
        return {"ok": True, "message": "Connexion Gemini (images) réussie."}
    except Exception as e:
        return {"ok": False, "message": f"Erreur Gemini : {e}"}


@router.get("/ollama-models")
def list_ollama_models(db: Session = Depends(get_db)):
    """Return the list of models available on the configured Ollama instance."""
    from ..services import ollama_service
    s = _get_or_create(db)
    ollama_url = s.ollama_url or "http://host.docker.internal:11434"
    models = ollama_service.list_models(ollama_url)
    return {"models": models}
