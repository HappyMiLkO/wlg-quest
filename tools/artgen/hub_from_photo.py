"""Хаб v7: реальное рабочее место стримера из Telegram-поста 39531 (18.12.2026).

Пост из @welovegames: «Вот моё рабочее место. На центральном мониторе я играю,
на правом читаю ваш чат, на левом вижу подписки и донаты...»
Исходник — фото 800×450 из поста (https://t.me/welovegames/39531), апскейл до 1024×576,
лёгкая резкость. Результат кладётся в T:/wlg_art/final/hub.png, откуда его забирает
postprocess.py (hub.jpg + og.jpg).

Запуск: python tools/artgen/hub_from_photo.py [путь_к_фото]
"""
import os
import sys
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
FINAL_DIR = Path(os.environ.get("WLG_FINAL_OUT", r"T:\wlg_art\final"))
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("WLG_HUB_PHOTO", r"T:\wlg_art\hub_real\post39531_1.jpg"))
SIZE = (1024, 576)


def main() -> int:
    if not SRC.exists():
        print("нет исходника:", SRC)
        return 1
    im = Image.open(SRC).convert("RGB")
    if im.size != SIZE:
        im = im.resize(SIZE, Image.LANCZOS)
    # лёгкая компенсация апскейла: резкость по контурам без пережога
    im = im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=3))
    FINAL_DIR.mkdir(parents=True, exist_ok=True)
    dst = FINAL_DIR / "hub.png"
    im.save(dst)
    print("hub:", SRC, "->", dst, im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
