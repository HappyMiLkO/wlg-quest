"""Собирает обзорные листы (contact sheet) из сырых сцен для быстрой проверки.

Запуск: python tools/artgen/contact.py [имя_файла_без_png ...]
Результат: T:/wlg_art/review/<имя>.jpg — сетка с подписями id и координатной сеткой 10%.
"""
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out"))
REVIEW_DIR = Path(os.environ.get("WLG_REVIEW_OUT", r"T:\wlg_art\review"))


def font(size: int):
    for name in ("consola.ttf", "arialbd.ttf", "arial.ttf"):
        p = Path(r"C:\Windows\Fonts") / name
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    return ImageFont.load_default()


def sheet(names: list[str], out_name: str, cols: int = 2, w: int = 960, grid: bool = True) -> None:
    tiles = []
    for n in names:
        p = RAW_DIR / f"{n}.png"
        if not p.exists():
            print("skip (нет файла):", n)
            continue
        im = Image.open(p).convert("RGB")
        h = round(im.height * w / im.width)
        im = im.resize((w, h), Image.LANCZOS)
        tiles.append((n, im))
    if not tiles:
        print("нечего собирать")
        return
    th = max(im.height for _, im in tiles)
    rows = (len(tiles) + cols - 1) // cols
    pad = 26
    label_h = 34
    canvas = Image.new("RGB", (cols * w + (cols + 1) * pad, rows * (th + label_h) + (rows + 1) * pad), (14, 14, 18))
    d = ImageDraw.Draw(canvas)
    f = font(20)
    small = font(13)
    for i, (n, im) in enumerate(tiles):
        cx = pad + (i % cols) * (w + pad)
        cy = pad + (i // cols) * (th + label_h + pad)
        d.text((cx + 2, cy + 4), n, fill=(255, 220, 120), font=f)
        canvas.paste(im, (cx, cy + label_h))
        if grid:
            for k in range(1, 10):
                gx = cx + round(im.width * k / 10)
                gy = cy + label_h + round(im.height * k / 10)
                color = (255, 255, 255) if k == 5 else (90, 90, 90)
                d.line([(gx, cy + label_h), (gx, cy + label_h + im.height)], fill=color, width=1)
                d.line([(cx, gy), (cx + im.width, gy)], fill=color, width=1)
                d.text((gx + 3, cy + label_h + 3), str(k * 10), fill=(255, 255, 120), font=small)
                d.text((cx + 3, gy + 3), str(k * 10), fill=(255, 255, 120), font=small)
    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    out = REVIEW_DIR / f"{out_name}.jpg"
    canvas.save(out, "JPEG", quality=88)
    print(out, canvas.size)


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args:
        args = ["hub"]
    sheet(args, args[0] if len(args) == 1 else "sheet")
