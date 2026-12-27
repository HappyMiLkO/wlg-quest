"""Процедурное пятно плесени для aqua/bath (вместо неудачной SDXL-генерации).

Рисует неровное тёмное пятно чёрно-зелёной плесени с влажным ореолом на прозрачном фоне.
PNG с альфой используется в композите с blend="multiply": ореол слегка затемняет стену,
ядро плесени даёт плотные тёмно-зелёные разводы. Запуск:
  python tools/artgen/make_mold_stain.py [out.png]
По умолчанию пишет в T:/wlg_art/props8/cut/mold-stain.png (переопределяется WLG_PROPS_DIR).
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

W, H = 720, 560


def smooth_noise(rng: np.random.Generator, sigma: float, w: int = W, h: int = H) -> np.ndarray:
    """Нормализованный гауссов шум с корреляционной длиной ~sigma пикселей."""
    small_w, small_h = max(4, int(w / max(2.0, sigma))), max(4, int(h / max(2.0, sigma)))
    small = rng.normal(size=(small_h, small_w)).astype(np.float32)
    im = Image.fromarray(small, mode="F").resize((w, h), Image.BICUBIC)
    arr = np.array(im, dtype=np.float32)
    arr -= arr.mean()
    arr /= arr.std() + 1e-6
    return arr


def smoothstep(x: np.ndarray, a: float, b: float) -> np.ndarray:
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make(seed: int = 8411) -> Image.Image:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / W
    v = yy / H

    # мягкая «оболочка»: пятно не должно упираться в края кадра
    edge = np.clip(np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) / 0.12, 0.0, 1.0)
    edge = smoothstep(edge, 0.0, 1.0)

    # несколько кластеров-очагов
    centers = [(0.46, 0.50, 0.26), (0.63, 0.38, 0.19), (0.34, 0.63, 0.18), (0.66, 0.66, 0.16), (0.5, 0.3, 0.14), (0.3, 0.38, 0.12)]
    cluster = np.zeros((H, W), dtype=np.float32)
    for cx, cy, r in centers:
        d = np.sqrt((u - cx) ** 2 + ((v - cy) * (H / W)) ** 2)
        cluster = np.maximum(cluster, np.exp(-(d / r) ** 2 * 2.2))

    big = smooth_noise(rng, 70)
    mid = smooth_noise(rng, 22)
    fine = smooth_noise(rng, 6)
    grain = smooth_noise(rng, 1.6)
    field = 0.62 * big + 0.36 * mid + 0.16 * fine + 0.05 * grain

    # влажный ореол (пошире) и плотное ядро плесени
    halo = smoothstep(field * 0.75 + cluster * 1.35 - 1.05, 0.0, 0.32) * edge
    core = smoothstep(field * 0.8 + cluster * 1.55 - 1.32 + 0.05 * fine, 0.0, 0.30) * edge
    core = np.maximum(core, smoothstep(field * 0.7 + cluster * 1.9 - 1.62, 0.0, 0.22) * edge)
    powdery = smoothstep(mid * 0.55 + fine * 0.45 + cluster * 0.6 - 0.62, 0.0, 0.5) * core

    # мелкие спутники-точки вокруг очагов
    dots = np.zeros((H, W), dtype=np.float32)
    for cx, cy, r in centers:
        for _ in range(160):
            ang = rng.uniform(0, 2 * np.pi)
            rad = abs(rng.normal(0, r * 0.85))
            px = cx + np.cos(ang) * rad
            py = cy + np.sin(ang) * rad * (H / W) * (W / H)
            pr = rng.uniform(0.0018, 0.0075)
            if px < 0.02 or px > 0.98 or py < 0.02 or py > 0.98:
                continue
            d = np.sqrt((u - px) ** 2 + (v - py) ** 2)
            dots = np.maximum(dots, np.exp(-((d / pr) ** 2) * 1.6) * rng.uniform(0.35, 0.95))
    dots = np.clip(dots * edge, 0.0, 1.0)

    alpha = np.clip(halo * 0.42 + core * 0.8 + dots * 0.6, 0.0, 0.97)

    # цвета: влажный буро-серый ореол, тёмное чёрно-зелёное ядро, серо-зелёные «опудренные» участки
    damp = np.array([0.56, 0.49, 0.38], dtype=np.float32)
    black = np.array([0.055, 0.075, 0.045], dtype=np.float32)
    green = np.array([0.16, 0.235, 0.115], dtype=np.float32)
    powder = np.array([0.43, 0.47, 0.37], dtype=np.float32)

    col = np.zeros((H, W, 3), dtype=np.float32)
    col[:] = damp
    g_mix = np.clip(0.5 + 0.38 * mid + 0.22 * fine, 0.0, 1.0)[..., None]
    mold = black * (1 - g_mix) + green * g_mix
    core_a = np.clip(core * 1.6, 0.0, 1.0)[..., None]
    col = col * (1 - core_a) + mold * core_a
    pw = np.clip(powdery * 0.55, 0.0, 1.0)[..., None]
    col = col * (1 - pw) + powder * pw
    dot_a = np.clip(dots * 0.9, 0.0, 1.0)[..., None]
    col = col * (1 - dot_a) + black * 0.6 + green * 0.4 * dot_a

    rgb = np.clip(col, 0.0, 1.0)
    rgba = np.dstack([rgb, np.clip(alpha, 0.0, 1.0)])
    im = Image.fromarray((rgba * 255).astype(np.uint8), "RGBA")
    # лёгкое размытие краёв, чтобы пятно не выглядело вырезанным
    alpha_blur = im.getchannel("A").filter(ImageFilter.GaussianBlur(1.4))
    im.putalpha(alpha_blur)
    return im


def main() -> int:
    props_dir = Path(os.environ.get("WLG_PROPS_DIR", r"T:\wlg_art\props8\cut"))
    dst = Path(sys.argv[1]) if len(sys.argv) > 1 else props_dir / "mold-stain.png"
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = make()
    im.save(dst)
    print("сохранено:", dst, im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
