"""Пятая итерация: «пустые» широкие кадры под вклейку векторных пропсов.

Модель упорно рисует главный предмет крупным планом, поэтому для комнат, где
важен реалистичный масштаб, генерируем саму локацию (без героя), а предметы
добавляем пропсами (composite_props.py): скрепка-статуэтка на подиуме сцены,
торт и кружка на столике в гостиной, микрофон и ключ в хранилище, банка с
личинками в ванной.

Запуск: generate.py --set scenes_v5
"""
from scenes import NEG, STYLE  # noqa: F401

SCENES = [
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 4222,
        "prompt": (
            "Wide shot of an empty flooded bathroom, old white bathtub, standing water on the tiled floor, "
            "moldy walls, window light, no people"
        ),
    },
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 4311,
        "prompt": (
            "Wide shot of an empty awards stage with a round black pedestal in the center, "
            "red velvet curtains, spotlights, red carpet, golden confetti, no people"
        ),
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 4322,
        "prompt": (
            "Wide shot of a dim storage room with wooden shelves full of boxes and old trophies, "
            "a wooden table in the foreground, warm lamp light, no people"
        ),
    },
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 4511,
        "prompt": (
            "Wide shot of a cozy living room with a red sofa, heart-shaped balloons, garlands, "
            "a round white coffee table in the foreground, warm evening light, no people"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
