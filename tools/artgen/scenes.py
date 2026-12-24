"""Актуальный набор сцен (v6: реалистичные интерьеры по фактам).

Пайплайн (generate.py --set scenes, composite_props.py, annotate.py, postprocess.py)
импортирует SCENES/NEG/STYLE отсюда. Предыдущие итерации — scenes_v5.py и раньше.
"""

from scenes_v6 import NEG, SCENES, STYLE  # noqa: F401
