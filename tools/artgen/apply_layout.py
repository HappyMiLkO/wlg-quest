"""Применяет координаты из layout.json к src/game/data.ts.

layout.json:
{
  "portals": { "aqua": [x, y, w, h], ... },
  "eggs":    { "monitor-left": [x, y, w, h], ... },
  "items":   {
    "wet-slippers": {
      "hotspot": [x, y, w, h],
      "crop":    [x, y, w, h],
      "art":     [x, y, w, h],            # рамка слоя предмета поверх фона
      "artSrc":  "assets/items/...",
      "artBlend": "normal" | "screen" | "multiply"
    }, ...
  }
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

BLEND_MODES = ("normal", "screen", "multiply")


def fmt(v) -> str:
    v = round(float(v), 1)
    return str(int(v)) if v == int(v) else str(v)


def rect(r) -> str:
    x, y, w, h = r
    return f"{{ x: {fmt(x)}, y: {fmt(y)}, w: {fmt(w)}, h: {fmt(h)} }}"


def item_block_pattern(item_id: str) -> re.Pattern:
    return re.compile(rf"(?m)^      \{{\n        id: '{re.escape(item_id)}',\n[\s\S]*?^      \}},")


def set_item_field(block: str, field: str, value: str, after: str | None = None) -> tuple[str, bool]:
    """Обновляет поле предмета в data.ts; если его нет — вставляет после поля `after`."""
    pat = re.compile(rf"(?m)^        {re.escape(field)}: .*,$")
    if pat.search(block):
        return pat.sub(lambda m: f"        {field}: {value},", block, count=1), True
    if after:
        anchor = re.compile(rf"(?m)^        {re.escape(after)}: .*,$")
        if anchor.search(block):
            return anchor.sub(lambda m: f"{m.group(0)}\n        {field}: {value},", block, count=1), True
    return block, False


def unquote_js(s: str) -> str:
    return s.replace("\\", "\\\\").replace("'", "\\'")


def main() -> int:
    check = "--check" in sys.argv
    layout = json.loads(LAYOUT.read_text(encoding="utf-8"))
    src = DATA.read_text(encoding="utf-8")
    out = src
    missing = []

    for item_id, vals in layout.get("items", {}).items():
        m = item_block_pattern(item_id).search(out)
        if not m:
            missing.append(f"item {item_id}")
            continue
        block = m.group(0)
        ok = True
        for field in ("hotspot", "crop", "art"):
            if field not in vals:
                continue
            after = "crop" if field == "art" else None
            block, found = set_item_field(block, field, rect(vals[field]), after)
            ok = ok and found
        if vals.get("artSrc") is not None:
            block, found = set_item_field(block, "artSrc", f"'{unquote_js(str(vals['artSrc']))}'", after="art")
            ok = ok and found
        if vals.get("artBlend") is not None:
            blend = str(vals["artBlend"])
            if blend not in BLEND_MODES:
                missing.append(f"item {item_id}.artBlend={blend}")
                continue
            block, found = set_item_field(block, "artBlend", f"'{blend}'", after="artSrc")
            ok = ok and found
        if not ok:
            missing.append(f"item {item_id} (нет поля для вставки)")
            continue
        out = out[: m.start()] + block + out[m.end() :]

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
    print(
        "data.ts обновлён:",
        len(layout.get("items", {})),
        "предметов,",
        len(layout.get("portals", {})),
        "порталов,",
        len(layout.get("eggs", {})),
        "пасхалок",
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
