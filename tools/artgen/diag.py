"""Диагностика скорости генерации: python diag.py [model|seq] [width] [height] [steps]"""
import sys
import time

import torch

MODE = sys.argv[1] if len(sys.argv) > 1 else "seq"
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
H = int(sys.argv[3]) if len(sys.argv) > 3 else 576
STEPS = int(sys.argv[4]) if len(sys.argv) > 4 else 8

t0 = time.time()


def log(*a):
    print(f"[{time.time() - t0:7.1f}s]", *a, flush=True)


from diffusers import EulerDiscreteScheduler, StableDiffusionXLPipeline  # noqa: E402

log("diffusers imported")
base = r"G:\wlg_art\models\sdxl-base"
pipe = StableDiffusionXLPipeline.from_pretrained(
    base,
    torch_dtype=torch.float16,
    variant="fp16",
    local_files_only=True,
    add_watermarker=False,
    use_safetensors=True,
)
log("pipeline loaded; cuda alloc GB", round(torch.cuda.memory_allocated() / 1e9, 2))
pipe.load_lora_weights(
    r"G:\wlg_art\models\lightning",
    weight_name="sdxl_lightning_8step_lora.safetensors",
    adapter_name="lightning",
)
pipe.set_adapters(["lightning"], adapter_weights=[1.0])
pipe.fuse_lora()
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing="trailing")
pipe.set_progress_bar_config(disable=True)
try:
    pipe.enable_attention_slicing()
except Exception as exc:
    log("attention slicing:", exc)
for fn in ("enable_tiling", "enable_slicing"):
    try:
        getattr(pipe.vae, fn)()
    except Exception as exc:
        log("vae", fn, exc)
log("lora fused + slicing; cuda alloc GB", round(torch.cuda.memory_allocated() / 1e9, 2))
if MODE == "model":
    pipe.enable_model_cpu_offload()
elif MODE == "seq":
    pipe.enable_sequential_cpu_offload()
else:
    pipe.to("cuda")
log("offload set:", MODE)


def cb(p, step, timestep, kwargs):
    log("step", step, "cuda alloc GB", round(torch.cuda.memory_allocated() / 1e9, 2), "reserved", round(torch.cuda.memory_reserved() / 1e9, 2))
    return kwargs


gen = torch.Generator(device="cuda").manual_seed(101)
img = pipe(
    prompt=(
        "Semi-realistic digital painting, cozy dark streamer room at night, warm red light, wide wooden desk, "
        "three glowing monitors, red mug, gamepad, notebook, figurines on shelf, rich cinematic lighting, high detail"
    ),
    negative_prompt="text, watermark, blurry, lowres, people, hands, frame, cartoon, anime",
    width=W,
    height=H,
    num_inference_steps=STEPS,
    guidance_scale=1.5,
    generator=gen,
    callback_on_step_end=cb,
).images[0]
log("generated; cuda alloc GB", round(torch.cuda.memory_allocated() / 1e9, 2))
out = rf"T:\wlg_art\out\_diag_{MODE}_{W}x{H}.png"
img.save(out)
log("saved", out)
