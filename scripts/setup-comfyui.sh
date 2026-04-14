#!/usr/bin/env bash
set -euo pipefail

# ──────────────────────────────────────────────────────────────
# Install ComfyUI + SDXL-Lightning for local image generation
# Designed for macOS Apple Silicon (M1/M2/M3/M4)
# ──────────────────────────────────────────────────────────────

COMFYUI_DIR="${COMFYUI_DIR:-$HOME/comfyui}"
MODELS_DIR="$COMFYUI_DIR/models"

echo "============================================"
echo "  ComfyUI Setup for myStoryTeller"
echo "============================================"
echo ""
echo "Install directory: $COMFYUI_DIR"
echo ""

# ── 1. Clone ComfyUI ──────────────────────────────────────────
if [ -d "$COMFYUI_DIR/.git" ]; then
    echo "[1/4] ComfyUI already cloned, pulling latest..."
    cd "$COMFYUI_DIR" && git pull --ff-only
else
    echo "[1/4] Cloning ComfyUI..."
    git clone https://github.com/comfyanonymous/ComfyUI.git "$COMFYUI_DIR"
fi

cd "$COMFYUI_DIR"

# ── 2. Python venv + dependencies ─────────────────────────────
echo ""
echo "[2/4] Setting up Python virtual environment..."

if [ ! -d "$COMFYUI_DIR/venv" ]; then
    python3 -m venv venv
fi

source venv/bin/activate

pip install --upgrade pip -q
pip install torch torchvision torchaudio -q
pip install -r requirements.txt -q

echo "  Python dependencies installed."

# ── 3. Download models ────────────────────────────────────────
echo ""
echo "[3/4] Downloading models (this may take a while on first run)..."

CKPT_DIR="$MODELS_DIR/checkpoints"
LORA_DIR="$MODELS_DIR/loras"
mkdir -p "$CKPT_DIR" "$LORA_DIR"

# SDXL Base 1.0 (~6.5 GB)
SDXL_BASE="$CKPT_DIR/sd_xl_base_1.0.safetensors"
if [ ! -f "$SDXL_BASE" ]; then
    echo "  Downloading SDXL Base 1.0 (~6.5 GB)..."
    curl -L -o "$SDXL_BASE" \
        "https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/resolve/main/sd_xl_base_1.0.safetensors"
else
    echo "  SDXL Base 1.0 already present."
fi

# SDXL-Lightning 4-step LoRA (~400 MB)
LIGHTNING_LORA="$LORA_DIR/sdxl_lightning_4step_lora.safetensors"
if [ ! -f "$LIGHTNING_LORA" ]; then
    echo "  Downloading SDXL-Lightning 4-step LoRA (~400 MB)..."
    curl -L -o "$LIGHTNING_LORA" \
        "https://huggingface.co/ByteDance/SDXL-Lightning/resolve/main/sdxl_lightning_4step_lora.safetensors"
else
    echo "  SDXL-Lightning 4-step LoRA already present."
fi

deactivate

# ── 4. Done ───────────────────────────────────────────────────
echo ""
echo "[4/4] Setup complete!"
echo ""
echo "To start ComfyUI, run:"
echo "  $(dirname "$0")/start-comfyui.sh"
echo ""
echo "Or manually:"
echo "  cd $COMFYUI_DIR && source venv/bin/activate && python main.py --listen 0.0.0.0 --port 8188"
echo ""
