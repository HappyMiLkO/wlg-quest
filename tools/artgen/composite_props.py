"""Вклеивает векторные пропсы (tools/props/out/*.png) в сырые сцены по layout.json.

layout.json:
  "props": {
    "<id>": { "scene": "zones/awards/vault", "src": "house-key", "rect": [x, y, w, h], "shadow": [dx, dy, blur, opacity] }
  }
rect — рамка в % сцены, пропс вписывается в неё с сохранением пропорций (contain) и центрируется.
Сырьё берётся из T:/wlg_art/out, результат — в T:/wlg_art/final/<scene>.png (все сцены, не только с пропсами).
Запуск: python tools/artgen/composite_props.py [scene ...]
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out"))
FINAL_DIR = Path(os.environ.get("WLG_FINAL_OUT", r"T:\wlg_art\final"))
PROPS_DIR = Path(os.environ.get("WLG_PROPS_DIR", str(ROOT / "tools" / "props" / "out")))


def fit(rect, im_w, im_h, scene_w, scene_h):
    x, y, w, h = rect
    bx, by = x / 100 * scene_w, y / 100 * scene_h
    bw, bh = w / 100 * scene_w, h / 100 * scene_h
    k = min(bw / im_w, bh / im_h)
    pw, ph = max(1, round(im_w * k)), max(1, round(im_h * k))
    px, py = round(bx + (bw - pw) / 2), round(by + (bh - ph) / 2)
    return px, py, pw, ph, (px / scene_w * 100, py / scene_h * 100, pw / scene_w * 100, ph / scene_h * 100)


def paste_prop(base: Image.Image, prop: Image.Image, px, py, pw, ph, shadow):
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
    # мягкая тёмная обводка-контур, чтобы пропс не «плавал» на пёстром фоне
    edge = Image.new("RGBA", (pw + 8, ph + 8), (0, 0, 0, 0))
    mask = Image.new("L", (pw + 8, ph + 8), 0)
    mask.paste(alpha, (4, 4))
    edge.putalpha(mask.point(lambda a: int(a * 0.55)))
    base.alpha_composite(edge.filter(ImageFilter.GaussianBlur(2.2)), (px - 4, py - 4))
    base.alpha_composite(prop, (px, py))


def main() -> int:
    layout = json.loads((HERE / "layout.json").read_text(encoding="utf-8"))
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
            x, y, w, h = p.get("rect") or [0, 0, 10, 10]
            sh = p.get("shadow", [0.035, 0.055, 0.035, 0.55])
            px, py, pw, ph, placed = fit([x, y, w, h], prop.width, prop.height, W, H)
            dx, dy, blur = round(sh[0] * pw), round(sh[1] * pw), max(0, round(sh[2] * pw))
            paste_prop(base, prop.resize((pw, ph), Image.LANCZOS), px, py, pw, ph, (dx, dy, blur, sh[3]))
            print(f"  {pid:<16} @ {scene}: placed [{', '.join(f'{round(v, 1)}' for v in placed)}]")
        dst = FINAL_DIR / f"{scene}.png"
        dst.parent.mkdir(parents=True, exist_ok=True)
        base.convert("RGB").save(dst)
    print("готово:", FINAL_DIR)
    return 0


if __name__ == "__main__":
    sys.exit(main())
