"""Актуальный набор сцен (v8: 22 комнаты, по 3–4 на локацию, + хаб).

Пайплайн (generate.py --set scenes, composite_props.py, annotate.py, postprocess.py)
импортирует SCENES/NEG/STYLE отсюда. Предыдущие итерации — scenes_v6.py, scenes_v7.py и раньше.
"""

from scenes_v8 import NEG, SCENES, STYLE  # noqa: F401
