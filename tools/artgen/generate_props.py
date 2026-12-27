"""Генерирует фотореалистичные пропсы предметов (SDXL base + Lightning 8-step LoRA)
и вырезает фон через rembg.

Запуск (PYTHONPATH=T:/wlg_art/pylibs, U2NET_HOME=T:/wlg_art/models/u2net):
  python tools/artgen/generate_props.py                 # сгенерировать всё, чего ещё нет
  python tools/artgen/generate_props.py --only heart-mug,straw-hat --force
  python tools/artgen/generate_props.py --size 448 --strength 0.72 --list

Векторный пропс из tools/props/out/<id>.png подаётся на вход img2img (strength 0.72),
чтобы сохранить композицию и детали, но получить фотореалистичную фактуру.

Результат:
  T:/wlg_art/props8/raw/<id>.png   — сырой кадр 448x448
  T:/wlg_art/props8/cut_src/<id>.png — вырезанный на прозрачном фоне пропс (или кадр для blend=screen)
  T:/wlg_art/props8/sheet.jpg        — общий лист для проверки
Капли «мокрого экрана» (wet-glass) рисуются отдельно: make_wet_glass.py -> props8/cut/wet-glass.png.
Готовые cut_src копируются в props8/cut/ (или WLG_PROPS_DIR=props8/cut_src для composite_props.py).
"""
import argparse
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scenes_v8 import NEG  # noqa: E402

MODELS_DIR = Path(os.environ.get("WLG_MODELS", r"G:\wlg_art\models"))
OUT_DIR = Path(os.environ.get("WLG_PROPS_OUT", r"T:\wlg_art\props8"))
RAW_DIR = OUT_DIR / "raw"
CUT_DIR = OUT_DIR / "cut_src"
ROOT = HERE.parents[1]
SOURCE_DIR = ROOT / "tools" / "props" / "out"

os.environ.setdefault("U2NET_HOME", r"T:\wlg_art\models\u2net")

PHOTO_NEG = (
    "cartoon, illustration, vector, flat, painting, drawing, clipart, lowres, jpeg artifacts, blurry, deformed, "
    "bad anatomy, multiple objects, duplicate, watermark, logo, signature, hands, people, person, background "
    "clutter, dark background, frame, border, drop shadow, text, letters, caption"
)
SCREEN_NEG = (
    "cartoon, illustration, vector, drawing, painting, lowres, blurry, deformed, watermark, logo, text, letters, "
    "people, day, bright background, white background, photo frame"
)


def studio(subject: str) -> str:
    return (
        f"Studio product photograph of {subject}, softbox lighting, sharp focus, high detail, "
        "centered, isolated on seamless pure white background, entire object in frame"
    )


# id -> (prompt, kind, seed[, strength]). kind: cut = img2img + rembg; cutw = img2img + заливка белого фона;
# photo / whitebg = t2i + rembg / заливка белого фона; screen = кадр на чёрном для blend=screen
PROPS = {
    "wet-slippers": (studio("a pair of wet blue rubber house slippers, glossy with water drops, side view"), "cut", 9101),
    "larvae-jar": (studio("a clear glass jar half filled with murky water and tiny mosquito larvae, metal screw lid"), "cut", 9102),
    "heart-mug": (studio("a white ceramic coffee mug with a red heart on the front, handle on the right, glossy ceramic"), "cut", 9103),
    "english-report": (studio("a stack of slightly crumpled white office paper sheets with a blue ballpoint pen lying on top, blank pages, top view"), "cut", 9104),
    "paperclip-award": (studio("a golden trophy statuette shaped like a large paper clip on a small black rectangular base, shiny gold metal"), "cut", 9105),
    "guest-list": (studio("a wooden clipboard with a blank white sheet of paper clipped to it, top view, slightly angled, lying flat"), "cut", 9106),
    "cursor": (studio("a golden trophy statuette shaped like a computer mouse cursor arrow on a small black rectangular base, shiny gold metal"), "cut", 9107),
    "alarm-clock": (studio("a golden trophy statuette shaped like a classic twin-bell alarm clock on a small black rectangular base, shiny gold metal"), "cut", 9108),
    "mic-award": (studio("a golden trophy statuette shaped like a vintage studio microphone on a small black rectangular base, shiny gold metal"), "cut", 9109),
    "house-key": (studio("a golden trophy statuette shaped like a large house key on a small black rectangular base, shiny gold metal"), "cut", 9110),
    "flower-lei": (studio("a tropical Hawaiian flower lei garland with pink, orange, yellow and white flowers and green leaves, arranged in an oval loop, top view"), "cutw", 9111),
    "dodo-stack": (studio("a stack of six plain orange cardboard pizza boxes neatly stacked, side view"), "cut", 9112, 0.6),
    "straw-hat": (studio("a straw sun hat with a red ribbon band, three-quarter view"), "cut", 9113),
    "ps-controller": (studio("a white wireless game controller with black joysticks and small colored buttons, three-quarter view"), "cut", 9114),
    "hawaiian-shirt": (studio("a neatly folded turquoise short-sleeve Hawaiian shirt with white palm leaves, pink flamingos and hibiscus flowers print, top view, lying flat"), "cut", 9115),
    "meetup-cable": (studio("a coiled white USB cable with metal connectors, thin white wire loop, product photo, top view, isolated on white background"), "cut", 9416, 0.86),
    "heart-cake": (studio("a festive heart-shaped cake: round white cream cake decorated with a glossy red glazed heart on top, white plate, one thin lit candle in the center, realistic food photography, side view"), "whitebg", 9421),
    "clown-mug": (studio("a white ceramic coffee mug with colorful clown faces printed on it, handle on the right, glossy"), "cut", 9119),
    "sword-cupcake": (studio("a pink frosted cupcake with dark berries in a paper wrapper and a green plastic sword pick on top"), "cut", 9120),
    "fanart-frame": (studio("a black wooden picture frame containing a child's drawing of a smiling cat and a red heart drawn with colored pencils on white paper, standing upright, front view"), "cut", 9121),
    "old-photo": (studio("a vintage wooden picture frame containing an old faded photograph of a 1990s computer desk with a CRT monitor, standing upright"), "cut", 9122),
    "snowman": (studio("a small decorative Christmas snowman figurine made of white glazed ceramic, red knit hat and red scarf, smiling"), "cut", 9123),
    "heart-ornament": (studio("a glossy red heart-shaped Christmas tree ornament with a gold cap and hanging loop"), "cut", 9124),
    "brevno-gingerbread": (studio("a single heart-shaped gingerbread cookie, golden brown baked dough, decorated with white icing outline and small white icing dots along the edge, lying flat, top view, realistic food photography"), "whitebg", 9422),
    "cutlery-tray": (studio("a rectangular wooden tray with stainless steel forks, spoons and knives neatly arranged in a row, top view"), "cut", 9126),
    "knit-hat": (studio("a black knitted beanie hat with two round ear flaps with pom-poms and a red and white striped trim, top view"), "cut", 9127),
    "stream-mousepad": (studio("a flat rectangular black gaming mousepad with a red heart made of game controller shapes and small stars printed on it, top view"), "cut", 9128),
    "sega-cartridge": (studio("a black 16-bit retro video game cartridge with a colorful printed label, standing upright, three-quarter view"), "cut", 9129),
    "diablo-hellfire": (studio("an old 1990s PC game box in worn cardboard, dark fantasy artwork with fiery gates of hell and a hooded demon, standing upright, three-quarter view"), "cut", 9130),
    "striped-elephant": (studio("a cute plush toy elephant, grey with dark grey stripes, sitting, three-quarter view"), "cut", 9131),
    "nosferatu-candle": (studio("a lit white wax candle in an antique brass candlestick holder, gothic style, flame burning"), "cut", 9132),
    "neverhood-clayman": (studio("a small handmade clay figurine of a funny orange-tan clay man with a big nose and round eyes, claymation character, standing"), "cut", 9133),
    "kyrandia-book": (studio("an old thick fantasy book with a dark burgundy cover, gold border and a green gem in the center, standing upright, front view"), "cut", 9134),
    # Плесень (mold-stain), капли на экране (wet-glass) и неон (neon-heart) рисуются процедурно:
    # make_mold_stain.py, make_wet_glass.py и make_neon_heart.py (режимы multiply / screen в composite_props.py)
}


def log(msg: str) -> None:
    print(msg, flush=True)


def build_pipe():
    import torch
    from diffusers import EulerDiscreteScheduler, StableDiffusionXLPipeline

    pipe = StableDiffusionXLPipeline.from_pretrained(
        str(MODELS_DIR / "sdxl-base"),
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
    except Exception:
        pass
    for fn in ("enable_tiling", "enable_slicing"):
        try:
            getattr(pipe.vae, fn)()
        except Exception:
            pass
    pipe.enable_sequential_cpu_offload()
    return pipe


def cut_white_bg(img, tol: int = 246, sat: int = 10, edge_soft: float = 0.8):
    """Вырезает предмет с чистого белого фона заливкой от краёв (для белых/тонких пропсов,
    которые rembg теряет: торт на белой тарелке, тонкая гирлянда)."""
    from collections import deque

    import numpy as np
    from PIL import Image, ImageFilter

    rgb = np.asarray(img.convert("RGB")).astype(np.int16)
    mn, mx = rgb.min(axis=2), rgb.max(axis=2)
    cand = (mn >= tol) & ((mx - mn) <= sat)
    h, w = cand.shape
    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    mask = Image.fromarray((~bg).astype(np.uint8) * 255, "L")
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(edge_soft))
    out = img.convert("RGBA")
    out.putalpha(mask)
    bbox = out.getchannel("A").getbbox()
    if bbox:
        pad = 6
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        out = out.crop(bbox)
    return out


def make_sheet() -> None:
    from PIL import Image, ImageDraw, ImageFont

    files = sorted(CUT_DIR.glob("*.png"))
    if not files:
        return
    cell = 200
    cols = 6
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 22)), (92, 98, 104))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 14)
    except Exception:
        font = ImageFont.load_default()
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGBA")
        im.thumbnail((cell - 16, cell - 16), Image.LANCZOS)
        x = (i % cols) * cell + (cell - im.width) // 2
        y = (i // cols) * (cell + 22) + 20 + (cell - im.height) // 2
        if im.mode == "RGBA":
            sheet.paste(im, (x, y), im)
        else:
            sheet.paste(im, (x, y))
        d.text(((i % cols) * cell + 6, (i // cols) * (cell + 22) + 2), f.stem, fill=(255, 255, 255), font=font)
    sheet.save(OUT_DIR / "sheet.jpg", "JPEG", quality=90)
    log(f"sheet: {OUT_DIR / 'sheet.jpg'} ({len(files)} props)")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="id пропсов через запятую")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--size", type=int, default=448)
    ap.add_argument("--steps", type=int, default=8)
    ap.add_argument("--cfg", type=float, default=1.5)
    ap.add_argument("--strength", type=float, default=0.72)
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()

    if args.list:
        for pid in PROPS:
            print(pid)
        return 0

    only = {x.strip() for x in args.only.split(",") if x.strip()}
    todo = [pid for pid in PROPS if (not only or pid in only)]
    if not args.force:
        todo = [pid for pid in todo if not (CUT_DIR / f"{pid}.png").exists()]
    if not todo:
        log("нечего генерировать: все выбранные пропсы уже готовы")
        make_sheet()
        return 0

    import torch
    from PIL import Image
    from diffusers import StableDiffusionXLImg2ImgPipeline

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    CUT_DIR.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    pipe = build_pipe()
    img2img = StableDiffusionXLImg2ImgPipeline(**pipe.components)
    img2img.set_progress_bar_config(disable=True)
    log(f"pipeline ready in {time.time() - t0:.1f}s; generating {len(todo)} props at {args.size}x{args.size} (strength {args.strength})")

    rembg_session = None
    for i, pid in enumerate(todo):
        entry = PROPS[pid]
        prompt, kind, seed = entry[0], entry[1], entry[2]
        strength = entry[3] if len(entry) > 3 else args.strength
        started = time.time()
        neg = SCREEN_NEG if kind == "screen" else PHOTO_NEG
        generator = torch.Generator(device="cuda").manual_seed(seed)
        if kind in ("screen", "photo", "whitebg"):
            img = pipe(
                prompt=prompt,
                negative_prompt=neg,
                width=args.size,
                height=args.size,
                num_inference_steps=args.steps,
                guidance_scale=args.cfg,
                generator=generator,
            ).images[0]
        else:
            # img2img от векторного пропса: сохраняет композицию и узнаваемость,
            # но перерисовывает предмет в фотореалистичную студийную фотографию.
            src = Image.open(SOURCE_DIR / f"{pid}.png").convert("RGBA")
            side = max(src.width, src.height)
            square = Image.new("RGBA", (side, side), (255, 255, 255, 255))
            square.alpha_composite(src, ((side - src.width) // 2, (side - src.height) // 2))
            init = square.convert("RGB").resize((args.size, args.size), Image.LANCZOS)
            init.save(RAW_DIR / f"{pid}_init.png")
            img = img2img(
                prompt=prompt,
                negative_prompt=neg,
                image=init,
                strength=strength,
                num_inference_steps=args.steps,
                guidance_scale=args.cfg,
                generator=generator,
            ).images[0]
        raw_path = RAW_DIR / f"{pid}.png"
        img.save(raw_path)
        if kind == "screen":
            img.convert("RGB").save(CUT_DIR / f"{pid}.png")
        elif kind in ("whitebg", "cutw"):
            cut_white_bg(img).save(CUT_DIR / f"{pid}.png")
        else:
            if rembg_session is None:
                from rembg import new_session

                rembg_session = new_session("u2net")
            from rembg import remove

            cut = remove(img.convert("RGBA"), session=rembg_session, alpha_matting=False)
            bbox = cut.getchannel("A").getbbox()
            if bbox:
                pad = 6
                bbox = (
                    max(0, bbox[0] - pad),
                    max(0, bbox[1] - pad),
                    min(cut.width, bbox[2] + pad),
                    min(cut.height, bbox[3] + pad),
                )
                cut = cut.crop(bbox)
            cut.save(CUT_DIR / f"{pid}.png")
        log(f"[{i + 1}/{len(todo)}] {pid} saved in {time.time() - started:.1f}s")
        torch.cuda.empty_cache()

    make_sheet()
    log("ALL DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
