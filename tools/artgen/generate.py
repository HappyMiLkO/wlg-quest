"""Локальная генерация сцен игры: SDXL base + SDXL-Lightning 8-step LoRA.

Запуск (из папки проекта, с PYTHONPATH на библиотеки и python из venv с torch):
  python tools/artgen/generate.py                 # сгенерировать всё, что ещё не готово
  python tools/artgen/generate.py --only hub,aqua_hall --force
  python tools/artgen/generate.py --list

По умолчанию используется sequential CPU offload: на GTX 1060 6GB model offload
не помещается в VRAM (UNet 5.1 ГБ) и уходит в системную память, что в разы медленнее.
С sequential offload один кадр 1024x576 (8 шагов, CFG 1.5) генерируется ~90 секунд.

Результаты складываются в T:/wlg_art/out (или WLG_RAW_OUT) как PNG + JSON с метаданными.
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scenes import NEG, SCENES  # noqa: E402

MODELS_DIR = Path(os.environ.get("WLG_MODELS", r"G:\wlg_art\models"))
OUT_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out"))


def log(msg: str) -> None:
    print(msg, flush=True)


def build_pipeline(args):
    import torch
    from diffusers import EulerDiscreteScheduler, StableDiffusionXLPipeline

    base = MODELS_DIR / "sdxl-base"
    pipe = StableDiffusionXLPipeline.from_pretrained(
        str(base),
        torch_dtype=torch.float16,
        variant="fp16",
        local_files_only=True,
        add_watermarker=False,
        use_safetensors=True,
    )
    pipe.load_lora_weights(
        str(MODELS_DIR / "lightning"),
        weight_name="sdxl_lightning_8step_lora.safetensors",
        adapter_name="lightning",
    )
    pipe.set_adapters(["lightning"], adapter_weights=[1.0])
    pipe.fuse_lora()
    pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing="trailing")
    pipe.set_progress_bar_config(disable=True)
    try:
        pipe.enable_attention_slicing()
    except Exception as exc:  # pragma: no cover
        log(f"attention slicing warning: {exc}")
    for fn in ("enable_tiling", "enable_slicing"):
        try:
            getattr(pipe.vae, fn)()
        except Exception as exc:  # pragma: no cover
            log(f"vae {fn} warning: {exc}")
    if args.offload == "sequential":
        pipe.enable_sequential_cpu_offload()
    elif args.offload == "model":
        pipe.enable_model_cpu_offload()
    else:
        pipe.to("cuda")
    return pipe


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", default="scenes", help="модуль с набором промптов: scenes | scenes_v2")
    ap.add_argument("--only", default="", help="id сцен через запятую")
    ap.add_argument("--force", action="store_true", help="перегенерировать готовые")
    ap.add_argument("--width", type=int, default=1024)
    ap.add_argument("--height", type=int, default=576)
    ap.add_argument("--steps", type=int, default=8)
    ap.add_argument("--cfg", type=float, default=1.5)
    ap.add_argument("--offload", default="sequential", choices=["sequential", "model", "none"])
    ap.add_argument("--seed-offset", type=int, default=0)
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()

    gen = __import__(args.set)
    SCENES = gen.SCENES
    NEG = gen.NEG

    if args.list:
        for s in SCENES:
            print(s["id"], "->", s["out"])
        return 0

    only = {x.strip() for x in args.only.split(",") if x.strip()}
    todo = [s for s in SCENES if (not only or s["id"] in only)]
    if not args.force:
        todo = [s for s in todo if not (OUT_DIR / f"{s['out']}.png").exists()]
    if not todo:
        log("нечего генерировать: все выбранные сцены уже готовы")
        return 0

    import torch

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    pipe = build_pipeline(args)
    log(f"pipeline ready in {time.time() - t0:.1f}s; generating {len(todo)} scene(s) at {args.width}x{args.height}, {args.steps} steps, cfg {args.cfg}")

    for i, scene in enumerate(todo):
        out_png = OUT_DIR / f"{scene['out']}.png"
        out_png.parent.mkdir(parents=True, exist_ok=True)
        seed = scene["seed"] + args.seed_offset
        started = time.time()

        def run():
            gen = torch.Generator(device="cuda").manual_seed(seed)
            return pipe(
                prompt=scene["prompt"],
                negative_prompt=scene.get("negative", NEG),
                width=args.width,
                height=args.height,
                num_inference_steps=args.steps,
                guidance_scale=args.cfg,
                generator=gen,
            ).images[0]

        try:
            image = run()
        except torch.cuda.OutOfMemoryError:
            log(f"[{scene['id']}] CUDA OOM — очищаю кэш и пробую ещё раз")
            torch.cuda.empty_cache()
            image = run()
        image.save(out_png)
        meta = {
            "id": scene["id"],
            "seed": seed,
            "width": args.width,
            "height": args.height,
            "steps": args.steps,
            "cfg": args.cfg,
            "prompt": scene["prompt"],
            "negative": scene.get("negative", NEG),
            "seconds": round(time.time() - started, 1),
        }
        (OUT_DIR / f"{scene['out']}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        log(f"[{i + 1}/{len(todo)}] {scene['id']} saved in {meta['seconds']}s (total {time.time() - t0:.0f}s)")
        torch.cuda.empty_cache()

    log("ALL DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
