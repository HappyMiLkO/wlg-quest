"""Процедурный неоновый знак «сердце» для birthday/living.

Рисует на чёрном фоне светящуюся трубку в форме сердца: яркое розово-белое ядро,
красная трубка, несколько слоёв ореола и слабый блик на «стекле». В композите
используется с blend="screen": чёрный фон ничего не меняет, а неон складывается
со стеной. Запуск:
  python tools/artgen/make_neon_heart.py [out.png]
По умолчанию пишет в T:/wlg_art/props8/cut/neon-heart.png (переопределяется WLG_PROPS_DIR).
"""
import math
import os
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 760, 700


def heart_points(n: int = 720) -> list[tuple[float, float]]:
    """Классическая кривая сердца, вписанная в холст с небольшими полями."""
    raw = []
    for i in range(n + 1):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        raw.append((x, y))
    xs = [p[0] for p in raw]
    ys = [p[1] for p in raw]
    minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
    pad_x, pad_top, pad_bot = 110, 100, 95
    scale = min((W - 2 * pad_x) / (maxx - minx), (H - pad_top - pad_bot) / (maxy - miny))
    cx = W / 2 - scale * (minx + maxx) / 2
    cy = pad_top + (H - pad_top - pad_bot) / 2 - scale * (miny + maxy) / 2
    return [(cx + x * scale, cy + y * scale) for x, y in raw]


def stroke_layer(points, width: int, blur: float, rgba=(255, 255, 255, 255)) -> Image.Image:
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.line(points, fill=rgba, width=width, joint="curve")
    # ровные торцы
    r = width / 2
    for x, y in (points[0], points[-1]):
        d.ellipse((x - r, y - r, x + r, y + r), fill=rgba)
    if blur > 0:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return layer


def make(seed: int = 8421) -> Image.Image:
    pts = heart_points()
    # Слой свечения: складываем несколько полупрозрачных размытых копий.
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    passes = [
        # (ширина, размытие, цвет, непрозрачность)
        (86, 42, (255, 8, 38), 0.50),
        (58, 24, (255, 12, 44), 0.72),
        (38, 12, (255, 18, 52), 0.95),
        (27, 3.2, (255, 24, 56), 1.0),
        (21, 1.6, (255, 46, 70), 1.0),
        (13, 1.0, (255, 120, 132), 1.0),
        (7, 0.8, (255, 205, 208), 1.0),
    ]
    for width, blur, (r, g, b), alpha in passes:
        layer = stroke_layer(pts, width, blur, (r, g, b, int(255 * alpha)))
        canvas = ImageChops.screen(canvas, layer.convert("RGB"))
    # Мягкий общий ореол, чтобы знак не выглядел наклейкой.
    halo = canvas.filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * 0.30))
    canvas = ImageChops.screen(canvas, halo)
    return canvas


def main() -> int:
    props_dir = Path(os.environ.get("WLG_PROPS_DIR", r"T:\wlg_art\props8\cut"))
    dst = Path(sys.argv[1]) if len(sys.argv) > 1 else props_dir / "neon-heart.png"
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = make()
    im.save(dst)
    print("сохранено:", dst, im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
