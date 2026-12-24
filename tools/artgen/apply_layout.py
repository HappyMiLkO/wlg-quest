"""Применяет координаты из layout.json к src/game/data.ts.

layout.json:
{
  "portals": { "aqua": [x, y, w, h], ... },
  "eggs":    { "monitor-left": [x, y, w, h], ... },
  "items":   { "lifebuoy": { "hotspot": [x, y, w, h], "crop": [x, y, w, h] }, ... }
}

Запуск: python tools/artgen/apply_layout.py [--check]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "src" / "game" / "data.ts"
LAYOUT = Path(__file__).resolve().parent / "layout.json"


def fmt(v) -> str:
    v = round(float(v), 1)
    return str(int(v)) if v == int(v) else str(v)


def rect(r) -> str:
    x, y, w, h = r
    return f"{{ x: {fmt(x)}, y: {fmt(y)}, w: {fmt(w)}, h: {fmt(h)} }}"


def main() -> int:
    check = "--check" in sys.argv
    layout = json.loads(LAYOUT.read_text(encoding="utf-8"))
    src = DATA.read_text(encoding="utf-8")
    out = src
    missing = []

    for item_id, rects in layout.get("items", {}).items():
        for field in ("hotspot", "crop"):
            if field not in rects:
                continue
            pat = re.compile(rf"(id: '{re.escape(item_id)}',[\s\S]{{0,2500}}?{field}: )\{{[^}}]*\}}")
            out, n = pat.subn(lambda m: m.group(1) + rect(rects[field]), out, count=1)
            if n == 0:
                missing.append(f"item {item_id}.{field}")

    for zone_id, r in layout.get("portals", {}).items():
        pat = re.compile(rf"(\n    id: '{re.escape(zone_id)}',[\s\S]{{0,2500}}?portal: )\{{[^}}]*\}}")
        out, n = pat.subn(lambda m: m.group(1) + rect(r), out, count=1)
        if n == 0:
            missing.append(f"portal {zone_id}")

    for egg_id, r in layout.get("eggs", {}).items():
        pat = re.compile(rf"(id: '{re.escape(egg_id)}',[\s\S]{{0,200}}?rect: )\{{[^}}]*\}}")
        out, n = pat.subn(lambda m: m.group(1) + rect(r), out, count=1)
        if n == 0:
            missing.append(f"egg {egg_id}")

    if missing:
        print("НЕ НАЙДЕНО:", ", ".join(missing))
        return 1
    if check:
        print("data.ts уже совпадает с layout.json" if out == src else "data.ts отличается от layout.json")
        return 0 if out == src else 2
    DATA.write_text(out, encoding="utf-8")
    print("data.ts обновлён:", len(layout.get("items", {})), "предметов,", len(layout.get("portals", {})), "порталов,", len(layout.get("eggs", {})), "пасхалок")
    return 0


if __name__ == "__main__":
    sys.exit(main())
