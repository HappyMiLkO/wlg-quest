"""Рисует поверх сцены сетку 10% и прямоугольники из layout.json (для проверки координат).

Запуск: python tools/artgen/annotate.py <scene> [<scene> ...]   # например hub aqua/hall awards/vault
Результат: T:/wlg_art/review/ann_<scene>.jpg
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out"))
FINAL_DIR = Path(os.environ.get("WLG_FINAL_OUT", r"T:\wlg_art\final"))
REVIEW_DIR = Path(os.environ.get("WLG_REVIEW_OUT", r"T:\wlg_art\review"))
LAYOUT = json.loads((HERE / "layout.json").read_text(encoding="utf-8"))


def font(size: int, bold: bool = False):
    for name in (("arialbd.ttf", "consolab.ttf") if bold else ("arial.ttf", "consola.ttf")):
        p = Path(r"C:\Windows\Fonts") / name
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_rect(d: ImageDraw.ImageDraw, im: Image.Image, r, color, label, f, fill_alpha=40):
    x, y, w, h = r
    W, H = im.size
    box = [x / 100 * W, y / 100 * H, (x + w) / 100 * W, (y + h) / 100 * H]
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rectangle(box, fill=(*color, fill_alpha))
    im.alpha_composite(overlay) if im.mode == "RGBA" else im.paste(Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB"), (0, 0))
    d.rectangle(box, outline=color, width=3)
    tw = d.textlength(label, font=f)
    lx = min(max(box[0] + 4, 4), W - tw - 10)
    ly = max(box[1] - 22, 4)
    d.rectangle([lx - 3, ly - 2, lx + tw + 5, ly + 19], fill=(0, 0, 0))
    d.text((lx, ly), label, fill=color, font=f)


def annotate(scene: str, width: int = 1280) -> Path | None:
    src = FINAL_DIR / f"{scene}.png"
    if not src.exists():
        src = RAW_DIR / f"{scene}.png"
    if not src.exists():
        print("нет файла:", src)
        return None
    im = Image.open(src).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    W, H = im.size
    f_small = font(15)
    f = font(19, bold=True)
    # сетка 10%
    for k in range(1, 10):
        gx = round(W * k / 10)
        gy = round(H * k / 10)
        color = (255, 255, 255) if k == 5 else (110, 110, 110)
        d.line([(gx, 0), (gx, H)], fill=color, width=1)
        d.line([(0, gy), (W, gy)], fill=color, width=1)
    for k in range(0, 10):
        for (tx, ty) in ((round(W * k / 10) + 3, 2), (round(W * (k + 1) / 10) - 30, 2)):
            d.text((tx, ty), str(k * 10), fill=(255, 255, 120), font=f_small)
        d.text((3, round(H * k / 10) + 3), str(k * 10), fill=(255, 255, 120), font=f_small)
        d.text((W - 28, round(H * k / 10) + 3), str(k * 10), fill=(255, 255, 120), font=f_small)

    if scene == "hub":
        for pid, r in LAYOUT.get("portals", {}).items():
            draw_rect(d, im, r, (80, 220, 255), f"portal:{pid}", f)
        for eid, r in LAYOUT.get("eggs", {}).items():
            draw_rect(d, im, r, (255, 120, 220), f"egg:{eid}", f, 25)
    for iid, data in LAYOUT.get("items", {}).items():
        if data.get("scene") != scene:
            continue
        for field, color in (("crop", (90, 200, 255)), ("hotspot", (255, 220, 60))):
            r = data.get(field)
            if r:
                draw_rect(d, im, r, color, f"{field}:{iid}", f)

    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    out = REVIEW_DIR / f"ann_{scene.replace('/', '_')}.jpg"
    im.save(out, "JPEG", quality=88)
    print(out)
    return out


def make_sheet(paths: list[Path], out_name: str) -> Path:
    from PIL import Image

    tiles = []
    w = 820
    for p in paths:
        im = Image.open(p).convert("RGB")
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        tiles.append((p.stem.replace("ann_", ""), im))
    cols = 2
    rows = (len(tiles) + cols - 1) // cols
    pad, lab = 14, 30
    f = font(20, bold=True)
    canvas = Image.new("RGB", (cols * w + (cols + 1) * pad, rows * (tiles[0][1].height + lab) + (rows + 1) * pad), (14, 14, 18))
    d = ImageDraw.Draw(canvas)
    for i, (name, im) in enumerate(tiles):
        cx = pad + (i % cols) * (w + pad)
        cy = pad + (i // cols) * (im.height + lab + pad)
        d.text((cx + 2, cy + 3), name, fill=(255, 220, 120), font=f)
        canvas.paste(im, (cx, cy + lab))
    out = REVIEW_DIR / f"{out_name}.jpg"
    canvas.save(out, "JPEG", quality=86)
    print(out)
    return out


if __name__ == "__main__":
    sys.path.insert(0, str(HERE))
    from scenes import SCENES

    raw_args = sys.argv[1:]
    sheet_name = None
    if raw_args and raw_args[0] == "--sheet":
        sheet_name = raw_args[1]
        raw_args = raw_args[2:]
    names = raw_args or [s["out"] for s in SCENES]
    made = [p for p in (annotate(n) for n in names) if p]
    if sheet_name:
        make_sheet(made, sheet_name)
