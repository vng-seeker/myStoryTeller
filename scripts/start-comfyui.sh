#!/usr/bin/env bash
set -euo pipefail

COMFYUI_DIR="${COMFYUI_DIR:-$HOME/comfyui}"

if [ ! -d "$COMFYUI_DIR" ]; then
    echo "ComfyUI not found at $COMFYUI_DIR"
    echo "Run setup-comfyui.sh first."
    exit 1
fi

cd "$COMFYUI_DIR"
source venv/bin/activate

echo "Starting ComfyUI on http://0.0.0.0:8188 ..."
echo "Press Ctrl+C to stop."
echo ""

exec python main.py --listen 0.0.0.0 --port 8188
