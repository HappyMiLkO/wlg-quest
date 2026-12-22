"""Считает CLIP-токены промптов (лимит SDXL — 77 вместе с BOS/EOS) и печатает обрезанный хвост.

Запуск: python tools/artgen/check_prompts.py [scenes | scenes_v2 | all]
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from transformers import CLIPTokenizer  # noqa: E402

TOK = Path(r"G:\wlg_art\models\sdxl-base\tokenizer")
tok = CLIPTokenizer.from_pretrained(str(TOK), local_files_only=True)

which = sys.argv[1] if len(sys.argv) > 1 else "all"
mods = ["scenes", "scenes_v2"] if which == "all" else [which]

for mod_name in mods:
    mod = __import__(mod_name)
    bad = 0
    print(f"== {mod_name}")
    for s in mod.SCENES:
        ids = tok(s["prompt"], truncation=False, add_special_tokens=True)["input_ids"]
        n = len(ids)
        flag = "OK " if n <= 77 else "OVER"
        if n > 77:
            bad += 1
        cut = tok.decode(ids[77:]) if n > 77 else ""
        print(f"{flag} {n:3d}  {s['id']:<18} {cut}")
    n_ids = tok(mod.NEG, truncation=False, add_special_tokens=True)["input_ids"]
    print(f"   NEG: {len(n_ids)} токенов" + ("" if len(n_ids) <= 77 else " -> ОБРЕЗАНО: " + tok.decode(n_ids[77:])))
    print(f"   промптов длиннее 77: {bad}\n")
