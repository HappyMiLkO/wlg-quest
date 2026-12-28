"""Готовит раздельные слои предметов и чистые фоны комнат для игры и редактора.

Раньше пропсы вклеивались в фон (composite_props.py -> final8). Теперь игра рисует
каждый предмет отдельным слоем поверх чистого фона, поэтому предмет можно двигать
и заменять без пересборки сцены.

Что делает скрипт:
  1. Берёт чистые сцены из WLG_RAW_OUT (по умолчанию T:/wlg_art/out8) и кладёт их
     в public/assets/zones/<локация>/<комната>.jpg (JPEG q86). hub не трогает.
  2. Для каждого из 36 предметов применяет к пропсу из WLG_PROPS_DIR (props8/cut)
     ту же обработку, что и composite_props.py (цветокор, поворот, squash, opacity,
     soft, тень, blend), и сохраняет готовый слой public/assets/items/<id>.webp
     с прозрачностью. Режим наложения (normal/screen/multiply) пишется в layout.json
     и применяется в игре через CSS mix-blend-mode.
  3. Прописывает в layout.json для каждого предмета:
       "art": [x, y, w, h],            — рамка слоя в % сцены
       "artSrc": "assets/items/<id>.webp",
       "artBlend": "normal" | "screen" | "multiply",
     а также корневой блок "itemDefaults" (исходные art/artBlend — для кнопки
     «Исходный рисунок» в редакторе).
     Если у предмета уже есть сохранённые art/artSrc (правил пользователь),
     они не перезаписываются — обновляются только фоны и базовые файлы слоёв.

Запуск: python tools/artgen/build_item_layers.py
        python tools/artgen/apply_layout.py   # перенести координаты в data.ts
"""
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LAYOUT_PATH = HERE / "layout.json"
RAW_DIR = Path(os.environ.get("WLG_RAW_OUT", r"T:\wlg_art\out8"))
PROPS_DIR = Path(os.environ.get("WLG_PROPS_DIR", r"T:\wlg_art\props8\cut"))
ASSETS_OUT = ROOT / "public" / "assets"
ITEMS_OUT = ASSETS_OUT / "items"

# id предмета -> id пропса в layout.json["props"] (у трёх предметов имена расходятся)
PROP_FOR_ITEM = {
    "wet-monitor": "wet-monitor-wet",
    "paperclip": "paperclip-award",
    "microphone": "mic-award",
}

LAYER_QUALITY = 90
BG_QUALITY = 86


def round1(v: float) -> float:
    return round(v * 10) / 10


def build_backgrounds(scenes: set[str]) -> int:
    """Чистые фоны только актуальных комнат из сырых сцен (без вклеенных пропсов)."""
    count = 0
    for raw in sorted(RAW_DIR.glob("zones/*/*.png")):
        rel = raw.relative_to(RAW_DIR)
        scene = rel.with_suffix("").as_posix()
        if scene not in scenes:
            continue
        dst = (ASSETS_OUT / rel).with_suffix(".jpg")
        dst.parent.mkdir(parents=True, exist_ok=True)
        im = Image.open(raw).convert("RGB")
        im.save(dst, "JPEG", quality=BG_QUALITY, optimize=True, progressive=True)
        print(f"  bg  {rel.with_suffix('.jpg')}  {im.width}x{im.height}  {dst.stat().st_size // 1024} KB")
        count += 1
    return count


def prepare_prop(cfg: dict, scene_w: int, scene_h: int):
    """Повторяет обработку composite_props.py: цветокор, поворот, вписывание, soft/opacity."""
    src = PROPS_DIR / f"{cfg['src']}.png"
    if not src.exists():
        raise FileNotFoundError(f"нет пропса {src}")
    prop = Image.open(src).convert("RGBA")
    rgb = prop.convert("RGB")
    if cfg.get("saturation") is not None:
        rgb = ImageEnhance.Color(rgb).enhance(float(cfg["saturation"]))
    if cfg.get("brightness") is not None:
        rgb = ImageEnhance.Brightness(rgb).enhance(float(cfg["brightness"]))
    if cfg.get("contrast") is not None:
        rgb = ImageEnhance.Contrast(rgb).enhance(float(cfg["contrast"]))
    if cfg.get("tint"):
        r, g, b = [int(c * 255) for c in cfg["tint"]]
        rgb = ImageChops.multiply(rgb, Image.new("RGB", rgb.size, (r, g, b)))
    prop = Image.merge("RGBA", (*rgb.split(), prop.getchannel("A")))

    rotate = cfg.get("rotate")
    if rotate:
        prop = prop.rotate(rotate, resample=Image.BICUBIC, expand=True)

    rx, ry, rw, rh = cfg.get("rect") or [0, 0, 10, 10]
    bx, by = rx / 100 * scene_w, ry / 100 * scene_h
    bw, bh = rw / 100 * scene_w, rh / 100 * scene_h
    squash = float(cfg.get("squash", 1.0))
    k = min(bw / prop.width, bh / (prop.height * squash))
    pw, ph = max(1, round(prop.width * k)), max(1, round(prop.height * k * squash))
    px, py = round(bx + (bw - pw) / 2), round(by + (bh - ph) / 2)
    prop = prop.resize((pw, ph), Image.LANCZOS)
    return prop, (px, py, pw, ph)


def build_layer(item_id: str, cfg: dict, scene_w: int, scene_h: int):
    """Возвращает (layer RGBA, art rect в процентах сцены, blend)."""
    blend = cfg.get("blend") or "normal"
    prop, (px, py, pw, ph) = prepare_prop(cfg, scene_w, scene_h)
    opacity = float(cfg.get("opacity", 1.0))
    soft = float(cfg.get("soft", 0.0))

    if blend == "screen":
        # Как paste_screen в composite_props: важен RGB всего прямоугольника, а не альфа;
        # чёрный фон даёт 0 при screen. Прозрачность слоя = opacity на весь прямоугольник.
        x0, y0 = px, py
        canvas = prop.copy()
        alpha = round(255 * opacity)
        canvas.putalpha(Image.new("L", canvas.size, alpha))
    else:
        if soft > 0:
            prop.putalpha(prop.getchannel("A").filter(ImageFilter.GaussianBlur(soft)))
        if opacity < 1.0:
            prop.putalpha(prop.getchannel("A").point(lambda a: int(a * opacity)))

        shadow = cfg.get("shadow") if blend != "screen" else None
        if blend == "normal" and shadow:
            dx, dy, blur = round(shadow[0] * pw), round(shadow[1] * pw), max(0, round(shadow[2] * pw))
            sh = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
            sh.putalpha(prop.getchannel("A").point(lambda a: int(a * shadow[3])))
            pad = blur * 3
            big = Image.new("RGBA", (pw + pad * 2, ph + pad * 2), (0, 0, 0, 0))
            big.paste(sh, (pad, pad))
            if blur > 0:
                big = big.filter(ImageFilter.GaussianBlur(blur))
            big_pos = (px - pad + dx, py - pad + dy)
            x0 = min(px, big_pos[0])
            y0 = min(py, big_pos[1])
            x1 = max(px + pw, big_pos[0] + big.width)
            y1 = max(py + ph, big_pos[1] + big.height)
            canvas = Image.new("RGBA", (x1 - x0, y1 - y0), (0, 0, 0, 0))
            canvas.alpha_composite(big, (big_pos[0] - x0, big_pos[1] - y0))
            canvas.alpha_composite(prop, (px - x0, py - y0))
        else:
            x0, y0 = px, py
            canvas = prop.copy()

    # Обрезаем прозрачные поля. Старый composite_props умножал blur тени на ширину пропса,
    # поэтому у теней бывал огромный почти невидимый ореол (alpha 1–3/255) — отсекаем его
    # порогом 4/255, чтобы рамка art была по самому предмету, а не по пустоте вокруг.
    if blend != "screen":
        alpha = canvas.getchannel("A")
        bbox = alpha.point(lambda a: 255 if a >= 4 else 0).getbbox()
        if bbox:
            canvas = canvas.crop(bbox)
            x0 += bbox[0]
            y0 += bbox[1]

    art = [
        round1(x0 / scene_w * 100),
        round1(y0 / scene_h * 100),
        round1(canvas.width / scene_w * 100),
        round1(canvas.height / scene_h * 100),
    ]
    # После округления рамка не должна вылезать за сцену.
    art[2] = min(art[2], round1(100 - art[0]))
    art[3] = min(art[3], round1(100 - art[1]))
    return canvas, art, blend


def main() -> int:
    layout = json.loads(LAYOUT_PATH.read_text(encoding="utf-8"))
    items = layout.get("items", {})
    props = layout.get("props", {})

    scenes = {item.get("scene") for item in items.values()}
    print("Чистые фоны комнат:")
    n_bg = build_backgrounds({s for s in scenes if s})

    ITEMS_OUT.mkdir(parents=True, exist_ok=True)
    defaults = layout.setdefault("itemDefaults", {})
    built = 0
    for item_id in items:
        prop_id = PROP_FOR_ITEM.get(item_id, item_id)
        if prop_id not in props:
            raise KeyError(f"для предмета {item_id} не найден пропс {prop_id}")
        cfg = props[prop_id]
        raw = RAW_DIR / f"{cfg['scene']}.png"
        if not raw.exists():
            raise FileNotFoundError(f"нет сырой сцены {raw}")
        with Image.open(raw) as im:
            scene_w, scene_h = im.size
        canvas, art, blend = build_layer(item_id, cfg, scene_w, scene_h)
        dst = ITEMS_OUT / f"{item_id}.webp"
        canvas.save(dst, "WEBP", quality=LAYER_QUALITY, method=6)

        defaults[item_id] = {"art": art, "artBlend": blend}
        item = items[item_id]
        # Первый запуск: заполняем поля. Пользовательские art/artSrc не затираем.
        if not item.get("art"):
            item["art"] = art
        if not item.get("artSrc"):
            item["artSrc"] = f"assets/items/{item_id}.webp"
        if not item.get("artBlend"):
            item["artBlend"] = blend
        built += 1
        print(
            f"  item {item_id:<18} -> {dst.name:<22} {canvas.width}x{canvas.height}  "
            f"{dst.stat().st_size // 1024} KB  art={art} blend={blend}"
        )

    LAYOUT_PATH.write_text(json.dumps(layout, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Готово: фонов {n_bg}, слоёв предметов {built}. layout.json обновлён.")
    print("Дальше: python tools/artgen/apply_layout.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
