"""Вклеивает фотореалистичные пропсы (generate_props.py -> T:/wlg_art/props8/cut) в сырые сцены по layout.json.

layout.json:
  "props": {
    "<id>": {
      "scene": "zones/awards/vault", "src": "house-key", "rect": [x, y, w, h],
      "shadow": [dx, dy, blur, opacity],     # мягкая тень от предмета (опционально)
      "opacity": 0.9,                         # прозрачность пропса (опционально)
      "soft": 2.0,                            # размытие краёв в пикселях (для пятен плесени)
      "blend": "screen",                      # режим наложения: normal (по умолчанию) | screen (неон)
      "rotate": -4,                           # поворот в градусах (опционально)
      "squash": 0.6,                          # сжатие по вертикали для предметов, лежащих плашмя
      "brightness": 0.95, "saturation": 0.85, "contrast": 1.0, "tint": [1, 0.98, 0.92]
    }
  }
rect — рамка в % сцены, пропс вписывается в неё с сохранением пропорций (contain) и центрируется,
squash дополнительно приплющивает по вертикали (вид сверху → перспектива стола).
Сырьё берётся из WLG_RAW_OUT (по умолчанию T:/wlg_art/out8), результат — в WLG_FINAL_OUT (T:/wlg_art/final8).
Запуск: python tools/artgen/composite_props.py [scene ...]
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out8"))
FINAL_DIR = Path(os.environ.get("WLG_FINAL_OUT", r"T:\wlg_art\final8"))
PROPS_DIR = Path(os.environ.get("WLG_PROPS_DIR", r"T:\wlg_art\props8\cut"))


def fit(rect, im_w, im_h, scene_w, scene_h, squash: float = 1.0):
    x, y, w, h = rect
    bx, by = x / 100 * scene_w, y / 100 * scene_h
    bw, bh = w / 100 * scene_w, h / 100 * scene_h
    k = min(bw / im_w, bh / (im_h * squash))
    pw, ph = max(1, round(im_w * k)), max(1, round(im_h * k * squash))
    px, py = round(bx + (bw - pw) / 2), round(by + (bh - ph) / 2)
    return px, py, pw, ph, (px / scene_w * 100, py / scene_h * 100, pw / scene_w * 100, ph / scene_h * 100)


def paste_shadow(base: Image.Image, prop: Image.Image, px, py, pw, ph, shadow):
    dx, dy, blur, op = shadow
    alpha = prop.getchannel("A")
    sh = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    sh.putalpha(alpha.point(lambda a: int(a * op)))
    if blur > 0:
        pad = blur * 3
        big = Image.new("RGBA", (pw + pad * 2, ph + pad * 2), (0, 0, 0, 0))
        big.paste(sh, (pad, pad))
        big = big.filter(ImageFilter.GaussianBlur(blur))
        base.alpha_composite(big, (px - pad + dx, py - pad + dy))
    else:
        base.alpha_composite(sh, (px + dx, py + dy))


def paste_screen(base: Image.Image, prop: Image.Image, px, py, pw, ph, opacity: float):
    # Экранный режим: чёрный фон кадра неона ничего не меняет, а светящиеся трубки добавляют свет.
    region = base.crop((px, py, px + pw, py + ph)).convert("RGB")
    glow = prop.convert("RGB")
    blended = ImageChops.screen(region, glow)
    if opacity < 1.0:
        blended = Image.blend(region, blended, opacity)
    base.paste(blended.convert("RGBA"), (px, py))


def paste_multiply(base: Image.Image, prop: Image.Image, px, py, pw, ph, opacity: float):
    # Режим умножения: белый фон/ореол не меняет стену, а тёмные пятна (плесень) затемняют её.
    region = base.crop((px, py, px + pw, py + ph)).convert("RGB")
    white = Image.new("RGB", (pw, ph), (255, 255, 255))
    masked = Image.composite(prop.convert("RGB"), white, prop.getchannel("A"))
    multiplied = ImageChops.multiply(region, masked)
    if opacity < 1.0:
        multiplied = Image.blend(region, multiplied, opacity)
    base.paste(multiplied.convert("RGBA"), (px, py))


def main() -> int:
    layout = json.loads((HERE / "layout.json").read_text(encoding="utf-8"))
    sys.path.insert(0, str(HERE))
    scenes = [s["out"] for s in __import__("scenes").SCENES]
    want = set(sys.argv[1:])
    props = layout.get("props", {})
    FINAL_DIR.mkdir(parents=True, exist_ok=True)
    for scene in scenes:
        if want and scene not in want:
            continue
        raw = RAW_DIR / f"{scene}.png"
        if not raw.exists():
            print("SKIP (нет сырья):", raw)
            continue
        base = Image.open(raw).convert("RGBA")
        W, H = base.size
        for pid, p in props.items():
            if p.get("scene") != scene:
                continue
            src = PROPS_DIR / f"{p['src']}.png"
            if not src.exists():
                print(f"  ! нет пропса {src}")
                continue
            prop = Image.open(src).convert("RGBA")
            rgb = prop.convert("RGB")
            if p.get("saturation") is not None:
                rgb = ImageEnhance.Color(rgb).enhance(float(p["saturation"]))
            if p.get("brightness") is not None:
                rgb = ImageEnhance.Brightness(rgb).enhance(float(p["brightness"]))
            if p.get("contrast") is not None:
                rgb = ImageEnhance.Contrast(rgb).enhance(float(p["contrast"]))
            if p.get("tint"):
                r, g, b = [int(c * 255) for c in p["tint"]]
                rgb = ImageChops.multiply(rgb, Image.new("RGB", rgb.size, (r, g, b)))
            prop = Image.merge("RGBA", (*rgb.split(), prop.getchannel("A")))
            rotate = p.get("rotate")
            if rotate:
                prop = prop.rotate(rotate, resample=Image.BICUBIC, expand=True)
            x, y, w, h = p.get("rect") or [0, 0, 10, 10]
            px, py, pw, ph, placed = fit([x, y, w, h], prop.width, prop.height, W, H, float(p.get("squash", 1.0)))
            prop = prop.resize((pw, ph), Image.LANCZOS)
            opacity = float(p.get("opacity", 1.0))
            soft = float(p.get("soft", 0.0))
            if soft > 0:
                alpha = prop.getchannel("A").filter(ImageFilter.GaussianBlur(soft))
                prop.putalpha(alpha)
            if opacity < 1.0:
                prop.putalpha(prop.getchannel("A").point(lambda a: int(a * opacity)))
            if p.get("blend") == "screen":
                paste_screen(base, prop, px, py, pw, ph, opacity)
            elif p.get("blend") == "multiply":
                paste_multiply(base, prop, px, py, pw, ph, opacity)
            else:
                if p.get("shadow"):
                    sh = p["shadow"]
                    dx, dy, blur = round(sh[0] * pw), round(sh[1] * pw), max(0, round(sh[2] * pw))
                    paste_shadow(base, prop, px, py, pw, ph, (dx, dy, blur, sh[3]))
                base.alpha_composite(prop, (px, py))
            print(f"  {pid:<18} @ {scene}: placed [{', '.join(f'{round(v, 1)}' for v in placed)}]")
        dst = FINAL_DIR / f"{scene}.png"
        dst.parent.mkdir(parents=True, exist_ok=True)
        base.convert("RGB").save(dst)
    print("готово:", FINAL_DIR)
    return 0


if __name__ == "__main__":
    sys.exit(main())
