"""Процедурная текстура «мокрый экран» для wet-monitor (aqua/room).

Рисует RGBA-слой конденсата: мутную плёнку, крупные свисающие капли с тёмной
преломляющей кромкой и ярким бликом, мелкую росу и вертикальные потёки.
Композит накладывает его обычным alpha-слоем поверх экрана монитора, поэтому
капли читаются и на светлом блике, и на тёмных участках. Запуск:
  python tools/artgen/make_wet_glass.py [out.png]
По умолчанию пишет в T:/wlg_art/props8/cut/wet-glass.png (переопределяется WLG_PROPS_DIR).
"""
import math
import os
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H = 640, 540


def drop_layer(rx: float, ry: float, rng: random.Random) -> Image.Image:
    """Одна капля: студенистое тело, тёмная кромка-преломление, блик сверху-слева и светлая дуга снизу."""
    pad = 8
    tw, th = int(2 * rx + 2 * pad), int(2 * ry + 2 * pad)
    tile = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    cx, cy = tw / 2, th / 2
    box = (cx - rx, cy - ry, cx + rx, cy + ry)
    # лёгкая тень-преломление под каплей (смещена вниз-вправо)
    d.ellipse((box[0] + rx * 0.10, box[1] + ry * 0.14, box[2] + rx * 0.10, box[3] + ry * 0.14), fill=(16, 36, 60, 70))
    # тело: холодный полупрозрачный студень
    d.ellipse(box, fill=(165, 198, 224, 82))
    # тонкий контур и тёмный серп-преломление по нижней кромке (заметен на светлом экране)
    ow = max(2, int(round(min(rx, ry) * 0.12)))
    d.ellipse(box, outline=(30, 58, 88, 75), width=max(1, ow // 2))
    d.arc(box, start=14, end=158, fill=(14, 38, 66, 175), width=ow)
    # светлая дуга по нижнему краю (отражение света внутри капли)
    arc_box = (cx - rx * 0.78, cy - ry * 0.78, cx + rx * 0.78, cy + ry * 0.78)
    d.arc(arc_box, start=32, end=148, fill=(238, 249, 255, 205), width=max(2, int(round(ow * 0.60))))
    # основной блик сверху-слева
    hx, hy = cx - rx * 0.32, cy - ry * 0.36
    hrx, hry = max(1.6, rx * 0.30), max(1.2, ry * 0.22)
    d.ellipse((hx - hrx, hy - hry, hx + hrx, hy + hry), fill=(255, 255, 255, 238))
    # маленький вторичный блик
    sx, sy = cx + rx * 0.30, cy - ry * 0.12
    sr = max(1.0, rx * 0.10)
    d.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=(255, 255, 255, 175))
    return tile.filter(ImageFilter.GaussianBlur(0.75))


def paste_drop(canvas: Image.Image, cx: float, cy: float, rx: float, ry: float, rng: random.Random) -> None:
    tile = drop_layer(rx, ry, rng)
    ox, oy = int(round(cx - tile.width / 2)), int(round(cy - tile.height / 2))
    canvas.alpha_composite(tile, (ox, oy)) if 0 <= ox and 0 <= oy and ox + tile.width <= canvas.width and oy + tile.height <= canvas.height else _paste_clip(canvas, tile, ox, oy)


def _paste_clip(canvas: Image.Image, tile: Image.Image, ox: int, oy: int) -> None:
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(canvas.width, ox + tile.width), min(canvas.height, oy + tile.height)
    if x0 >= x1 or y0 >= y1:
        return
    canvas.alpha_composite(tile.crop((x0 - ox, y0 - oy, x1 - ox, y1 - oy)), (x0, y0))


def add_trickle(canvas: Image.Image, x_top: float, y_top: float, length: float, width: float, rng: random.Random) -> None:
    """Потёк: извилистая дорожка конденсата с крупной каплей на нижнем конце."""
    steps = max(8, int(length / 4))
    phase, amp, freq = rng.uniform(0, 6.28), rng.uniform(4.0, 11.0), rng.uniform(0.018, 0.034)
    pts = []
    for i in range(steps + 1):
        k = i / steps
        y = y_top + length * k
        x = x_top + math.sin(phase + k * length * freq) * amp * (0.25 + 0.75 * k)
        pts.append((x, y))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # тёмные края дорожки
    d.line(pts, fill=(22, 46, 74, 95), width=int(round(width + 4)), joint="curve")
    # светлая вода
    d.line(pts, fill=(196, 222, 242, 118), width=max(2, int(round(width))), joint="curve")
    # блик по левой кромке
    hi = [(x - width * 0.28, y) for x, y in pts]
    d.line(hi, fill=(245, 252, 255, 175), width=max(1, int(round(width * 0.30))), joint="curve")
    layer = layer.filter(ImageFilter.GaussianBlur(0.9))
    canvas.alpha_composite(layer)
    bx, by = pts[-1]
    paste_drop(canvas, bx, by + width * 0.9, max(width * 1.25, 11.0), max(width * 1.45, 14.0), rng)


def make(seed: int = 8422) -> Image.Image:
    rng = random.Random(seed)
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # 1. Общая мутная плёнка конденсата: сильнее сверху и по краям.
    haze = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hp = haze.load()
    for y in range(H):
        for x in range(W):
            top = 1.0 - y / H
            edge = max(0.0, abs(x / W - 0.5) * 2 - 0.55) / 0.45
            a = int((0.075 + 0.075 * top + 0.045 * edge) * 255)
            hp[x, y] = (168, 196, 222, a)
    canvas.alpha_composite(haze)

    # 2. Мелкая роса-морось.
    mist = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    md = ImageDraw.Draw(mist)
    for _ in range(260):
        r = rng.uniform(1.2, 3.2)
        x, y = rng.uniform(8, W - 8), rng.uniform(8, H - 8)
        a = int(rng.uniform(45, 115))
        md.ellipse((x - r, y - r, x + r, y + r), fill=(215, 234, 248, a))
    mist = mist.filter(ImageFilter.GaussianBlur(1.0))
    canvas.alpha_composite(mist)

    # 3. Потёки (сверху вниз, разной длины).
    for i in range(8):
        x_top = rng.uniform(W * 0.08, W * 0.92)
        y_top = rng.uniform(-20, H * 0.34)
        length = rng.uniform(H * 0.22, H * 0.52)
        width = rng.uniform(6.0, 11.0)
        add_trickle(canvas, x_top, y_top, length, width, rng)
        if rng.random() < 0.65:
            # капля-спутник на дорожке
            k = rng.uniform(0.25, 0.7)
            y = y_top + length * k
            x = x_top + math.sin(y) * 2.0
            paste_drop(canvas, x + rng.uniform(-width, width), y, rng.uniform(8, 13), rng.uniform(9, 15), rng)

    # 4. Крупные «геройские» капли (читаются на экране ~120px шириной).
    hero = [(0.20, 0.22, 34, 40), (0.58, 0.16, 27, 32), (0.80, 0.34, 38, 43), (0.38, 0.45, 30, 36),
            (0.66, 0.56, 42, 48), (0.15, 0.62, 36, 42), (0.48, 0.80, 32, 37), (0.84, 0.74, 28, 33),
            (0.28, 0.36, 21, 25), (0.72, 0.42, 18, 22)]
    for fx, fy, rx, ry in hero:
        jx, jy = rng.uniform(-10, 10), rng.uniform(-8, 8)
        paste_drop(canvas, fx * W + jx, fy * H + jy, rx + rng.uniform(-3, 3), ry + rng.uniform(-3, 3), rng)

    # 5. Средние и мелкие капли.
    for _ in range(26):
        cx, cy = rng.uniform(18, W - 18), rng.uniform(18, H - 18)
        rx = rng.uniform(11, 20)
        paste_drop(canvas, cx, cy, rx, rx * rng.uniform(1.08, 1.28), rng)
    for _ in range(55):
        cx, cy = rng.uniform(10, W - 10), rng.uniform(10, H - 10)
        rx = rng.uniform(5.0, 9.0)
        paste_drop(canvas, cx, cy, rx, rx * rng.uniform(1.05, 1.25), rng)

    return canvas


def main() -> int:
    props_dir = Path(os.environ.get("WLG_PROPS_DIR", r"T:\wlg_art\props8\cut"))
    dst = Path(sys.argv[1]) if len(sys.argv) > 1 else props_dir / "wet-glass.png"
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = make()
    im.save(dst)
    print("сохранено:", dst, im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
