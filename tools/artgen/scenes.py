"""Актуальный набор сцен (v7: 21 сцена v6 + 10 сцен двух новых локаций).

Пайплайн (generate.py --set scenes, composite_props.py, annotate.py, postprocess.py)
импортирует SCENES/NEG/STYLE отсюда. Предыдущие итерации — scenes_v6.py и раньше.
"""

from scenes_v7 import NEG, SCENES, STYLE  # noqa: F401
