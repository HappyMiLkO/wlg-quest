"""Grid preview: python grid.py <scene> [<scene> ...] -> T:/wlg_art/review/g_<name>.jpg"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAW = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out6"))
OUT = Path(r"T:\wlg_art\review")
LAYOUT = json.loads((Path(__file__).resolve().parent / "layout.json").read_text(encoding="utf-8"))
FONT = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 14)


def grid(scene):
    im = Image.open(RAW / f"{scene}.png").convert("RGB")
    W, H = im.size
    d = ImageDraw.Draw(im)
    for k in range(1, 20):
        x = round(W * k / 20)
        col = (255, 255, 255) if k == 10 else ((255, 255, 0) if k % 2 == 0 else (90, 90, 90))
        d.line([(x, 0), (x, H)], fill=col, width=1)
        y = round(H * k / 20)
        d.line([(0, y), (W, y)], fill=col, width=1)
    for k in range(0, 10):
        for tx in (round(W * k / 10) + 3, round(W * (k + 1) / 10) - 28):
            d.text((tx, 2), str(k * 10), fill=(255, 255, 120), font=FONT)
        d.text((3, round(H * k / 10) + 2), str(k * 10), fill=(255, 255, 120), font=FONT)
    for pid, p in LAYOUT.get("props", {}).items():
        if p.get("scene") == scene:
            x, y, w, h = p["rect"]
            box = [x / 100 * W, y / 100 * H, (x + w) / 100 * W, (y + h) / 100 * H]
            d.rectangle(box, outline=(0, 255, 120), width=2)
    out = OUT / ("g_" + scene.replace("/", "_") + ".jpg")
    im.save(out, "JPEG", quality=88)
    print(out)


for s in sys.argv[1:]:
    grid(s)
