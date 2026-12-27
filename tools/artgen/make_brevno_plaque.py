"""Доводит пропс brevno-gingerbread: вырезает пряник (rembg isnet) и добавляет
розовую плашку «Я БРЕВНО» (по лору — «имбирный пряник с розовой табличкой»).

Запуск (нужен rembg из HelperPC venv):
  python tools/artgen/make_brevno_plaque.py
Читает  T:/wlg_art/props8/raw/brevno-gingerbread.png
Пишет   T:/wlg_art/props8/cut_src/brevno-gingerbread.png (RGBA с прозрачным фоном)
"""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from rembg import new_session, remove

ROOT = Path(os.environ.get("WLG_RAW_PATH", r"T:/wlg_art/props8/raw"))
OUT = Path(os.environ.get("WLG_CUT_SRC", r"T:/wlg_art/props8/cut_src"))
PID = "brevno-gingerbread"


def rounded_plaque(w: int, h: int, radius: int, text: str) -> Image.Image:
    """Розовая табличка с бликом, тенью и надписью; возвращает RGBA."""
    font_path = r"C:\Windows\Fonts\arialbd.ttf"
    size = int(h * 0.52)
    font = ImageFont.truetype(font_path, size)
    while font.getlength(text) > w - 28 and size > 10:
        size -= 2
        font = ImageFont.truetype(font_path, size)
    plaque = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(plaque)
    # лёгкая тень снизу и по краям
    sh = Image.new("RGBA", (w + 16, h + 16), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((8, 11, w + 8, h + 11), radius=radius, fill=(40, 10, 25, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(4))
    base = Image.new("RGBA", (w + 16, h + 16), (0, 0, 0, 0))
    base.alpha_composite(sh)
    pl = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dp = ImageDraw.Draw(pl)
    dp.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=(255, 116, 172, 255))
    # верхний блик и более светлая внутренняя рамка
    dp.rounded_rectangle((3, 3, w - 4, h - 4), radius=max(4, radius - 3), outline=(255, 190, 216, 255), width=3)
    dp.rounded_rectangle((5, 5, w - 6, int(h * 0.42)), radius=max(3, radius - 5), fill=(255, 148, 192, 110))
    # надпись
    tb = dp.textbbox((0, 0), text, font=font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    tx, ty = (w - tw) / 2 - tb[0], (h - th) / 2 - tb[1] - 1
    dp.text((tx + 1, ty + 2), text, font=font, fill=(120, 30, 60, 160))
    dp.text((tx, ty), text, font=font, fill=(74, 24, 38, 255))
    base.alpha_composite(pl, (8, 5))
    return base


def main() -> None:
    raw = Image.open(ROOT / f"{PID}.png").convert("RGB")
    session = new_session("isnet-general-use")
    cut = remove(raw, session=session).convert("RGBA")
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
    w, h = cut.size
    plaque = rounded_plaque(int(w * 0.53), int(h * 0.21), 14, "Я БРЕВНО")
    plaque = plaque.rotate(4, resample=Image.BICUBIC, expand=True)
    px = (w - plaque.width) // 2
    py = int(h * 0.50) - plaque.height // 2
    cut.alpha_composite(plaque, (px, py))
    out = cut.crop(cut.getchannel("A").getbbox())
    OUT.mkdir(parents=True, exist_ok=True)
    out.save(OUT / f"{PID}.png")
    print("saved", OUT / f"{PID}.png", out.size)


if __name__ == "__main__":
    main()
