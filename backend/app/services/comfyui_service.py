"""Generate images via a local ComfyUI instance using SDXL-Lightning."""

import copy
import logging
import random
import time
import uuid

import httpx

logger = logging.getLogger(__name__)

DEFAULT_COMFYUI_URL = "http://host.docker.internal:8188"
POLL_INTERVAL = 1.0
MAX_POLL_SECONDS = 300

# SDXL-Lightning 4-step workflow (API format).
# Nodes: KSampler with 4 steps, SDXL base checkpoint + Lightning LoRA,
# positive/negative CLIP prompts, empty latent 1024x1024, VAE decode, SaveImage.
_WORKFLOW_TEMPLATE: dict = {
    "1": {
        "class_type": "CheckpointLoaderSimple",
        "inputs": {
            "ckpt_name": "sd_xl_base_1.0.safetensors",
        },
    },
    "2": {
        "class_type": "LoraLoader",
        "inputs": {
            "lora_name": "sdxl_lightning_4step_lora.safetensors",
            "strength_model": 1.0,
            "strength_clip": 1.0,
            "model": ["1", 0],
            "clip": ["1", 1],
        },
    },
    "3": {
        "class_type": "CLIPTextEncode",
        "inputs": {
            "text": "__POSITIVE_PROMPT__",
            "clip": ["2", 1],
        },
    },
    "4": {
        "class_type": "CLIPTextEncode",
        "inputs": {
            "text": "ugly, blurry, low quality, text, watermark, signature, scary, dark, violent, nsfw",
            "clip": ["2", 1],
        },
    },
    "5": {
        "class_type": "EmptyLatentImage",
        "inputs": {
            "width": 1024,
            "height": 1024,
            "batch_size": 1,
        },
    },
    "6": {
        "class_type": "KSampler",
        "inputs": {
            "seed": 0,
            "steps": 4,
            "cfg": 1.5,
            "sampler_name": "euler",
            "scheduler": "sgm_uniform",
            "denoise": 1.0,
            "model": ["2", 0],
            "positive": ["3", 0],
            "negative": ["4", 0],
            "latent_image": ["5", 0],
        },
    },
    "7": {
        "class_type": "VAEDecode",
        "inputs": {
            "samples": ["6", 0],
            "vae": ["1", 2],
        },
    },
    "8": {
        "class_type": "SaveImage",
        "inputs": {
            "filename_prefix": "storyteller",
            "images": ["7", 0],
        },
    },
}


def _build_workflow(prompt: str) -> dict:
    """Return a deep copy of the workflow with prompt and random seed injected."""
    wf = copy.deepcopy(_WORKFLOW_TEMPLATE)
    wf["3"]["inputs"]["text"] = prompt
    wf["6"]["inputs"]["seed"] = random.randint(0, 2**32 - 1)
    return wf


def generate_image(base_url: str, prompt: str) -> bytes | None:
    """Generate an image via ComfyUI and return PNG bytes, or None on failure."""
    url = base_url.rstrip("/")
    client_id = uuid.uuid4().hex[:16]

    workflow = _build_workflow(prompt)
    payload = {"prompt": workflow, "client_id": client_id}

    try:
        resp = httpx.post(f"{url}/prompt", json=payload, timeout=30.0)
        resp.raise_for_status()
        prompt_id = resp.json()["prompt_id"]
    except Exception:
        logger.exception("Failed to submit ComfyUI prompt")
        return None

    logger.info("ComfyUI prompt %s submitted, polling for result...", prompt_id)

    elapsed = 0.0
    output_info = None

    while elapsed < MAX_POLL_SECONDS:
        time.sleep(POLL_INTERVAL)
        elapsed += POLL_INTERVAL

        try:
            hist_resp = httpx.get(f"{url}/history/{prompt_id}", timeout=10.0)
            hist_resp.raise_for_status()
            history = hist_resp.json()
        except Exception:
            continue

        if prompt_id not in history:
            continue

        outputs = history[prompt_id].get("outputs", {})
        for _node_id, node_out in outputs.items():
            images = node_out.get("images", [])
            if images:
                output_info = images[0]
                break

        if output_info:
            break

    if not output_info:
        logger.error("ComfyUI generation timed out or produced no image for prompt_id=%s", prompt_id)
        return None

    try:
        img_resp = httpx.get(
            f"{url}/view",
            params={
                "filename": output_info["filename"],
                "subfolder": output_info.get("subfolder", ""),
                "type": output_info.get("type", "output"),
            },
            timeout=30.0,
        )
        img_resp.raise_for_status()
        return img_resp.content
    except Exception:
        logger.exception("Failed to retrieve image from ComfyUI")
        return None


def check_connection(base_url: str) -> tuple[bool, str]:
    """Test if ComfyUI is reachable. Returns (ok, message)."""
    url = base_url.rstrip("/")
    try:
        resp = httpx.get(f"{url}/system_stats", timeout=5.0)
        resp.raise_for_status()
        stats = resp.json()
        device = stats.get("devices", [{}])[0].get("name", "unknown")
        vram = stats.get("devices", [{}])[0].get("vram_total", 0)
        vram_gb = vram / (1024 ** 3) if vram else 0
        return True, f"ComfyUI connecte. GPU : {device}" + (f" ({vram_gb:.1f} Go)" if vram_gb else "")
    except httpx.ConnectError:
        return False, f"Impossible de contacter ComfyUI a {url}. Verifiez qu'il est lance."
    except Exception as e:
        return False, f"Erreur ComfyUI : {e}"
