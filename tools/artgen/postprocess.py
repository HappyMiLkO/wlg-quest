"""Конвертирует сырые PNG из T:/wlg_art/out в JPEG для игры (public/assets) и делает og-картинку.

Запуск: python tools/artgen/postprocess.py
"""
import os
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out"))
FINAL_DIR = Path(os.environ.get("WLG_FINAL_OUT", r"T:\wlg_art\final"))
OUT_DIR = ROOT / "public" / "assets"


def convert(src: Path, dst: Path, width: int | None, quality: int) -> bool:
    if not src.exists():
        print(f"  SKIP (нет файла): {src}")
        return False
    im = Image.open(src).convert("RGB")
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)
    print(f"  {dst.relative_to(ROOT)}  {im.size[0]}x{im.size[1]}  {dst.stat().st_size // 1024} KB")
    return True


def main() -> int:
    from scenes import SCENES

    ok = 0
    for scene in SCENES:
        src = FINAL_DIR / f"{scene['out']}.png"
        if not src.exists():
            src = RAW_DIR / f"{scene['out']}.png"
        dst = OUT_DIR / ("hub.jpg" if scene["id"] == "hub" else f"{scene['out']}.jpg")
        if convert(src, dst, None, 86):
            ok += 1
    print(f"converted {ok}/{len(SCENES)}")

    hub = OUT_DIR / "hub.jpg"
    if hub.exists():
        im = Image.open(hub).convert("RGB")
        w = 1200
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        target_h = 630
        if im.height > target_h:
            top = max(0, (im.height - target_h) // 2)
            im = im.crop((0, top, w, top + target_h))
        og = OUT_DIR / "og.jpg"
        im.save(og, "JPEG", quality=84, optimize=True, progressive=True)
        print(f"  {og.relative_to(ROOT)}  {im.size[0]}x{im.size[1]}  {og.stat().st_size // 1024} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
