"""Скачивает SDXL base (fp16, diffusers) и Lightning LoRA для локальной генерации арта.

Запуск: python setup_models.py
Модели кладутся в WLG_MODELS (по умолчанию T:/wlg_art/models), чтобы не занимать диск C:.
"""
import os
import sys
import time

MODELS_DIR = os.environ.get("WLG_MODELS", r"T:\wlg_art\models")
BASE_DIR = os.path.join(MODELS_DIR, "sdxl-base")
LORA_DIR = os.path.join(MODELS_DIR, "lightning")

ALLOW = [
    "model_index.json",
    "scheduler/*",
    "text_encoder/config.json",
    "text_encoder/model.fp16.safetensors",
    "text_encoder_2/config.json",
    "text_encoder_2/model.fp16.safetensors",
    "tokenizer/*",
    "tokenizer_2/*",
    "unet/config.json",
    "unet/diffusion_pytorch_model.fp16.safetensors",
    "vae/config.json",
    "vae/diffusion_pytorch_model.fp16.safetensors",
]


def main() -> int:
    from huggingface_hub import hf_hub_download, snapshot_download

    os.makedirs(MODELS_DIR, exist_ok=True)
    t0 = time.time()
    print("downloading SDXL base ->", BASE_DIR, flush=True)
    snapshot_download(
        "stabilityai/stable-diffusion-xl-base-1.0",
        local_dir=BASE_DIR,
        allow_patterns=ALLOW,
        max_workers=4,
    )
    print("base done in %.0fs" % (time.time() - t0), flush=True)

    print("downloading Lightning 8-step LoRA ->", LORA_DIR, flush=True)
    hf_hub_download(
        "ByteDance/SDXL-Lightning",
        "sdxl_lightning_8step_lora.safetensors",
        local_dir=LORA_DIR,
    )
    print("ALL DONE in %.0fs" % (time.time() - t0), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
