"""Четвёртая итерация: сцены, где ключевой предмет получился «на пол экрана».

Задача — вернуть реалистичный масштаб: предмет стоит на полу/столе/полке,
а кадр показывает комнату целиком. Плюс приблизить вид к реальным фото
(скрепка-статуэтка, микрофон-статуэтка, торт с сердцем).

Запуск: generate.py --set scenes_v4
"""
from scenes import NEG, STYLE  # noqa: F401

SCENES = [
    {
        "id": "aqua_hall",
        "out": "zones/aqua/hall",
        "seed": 3211,
        "prompt": (
            "An orange lifebuoy hanging on the wall of a flooded hallway, wet wooden floor, "
            "orange towels on hooks, grey walls, dim window light, puddles, wide shot"
        ),
    },
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 3222,
        "prompt": (
            "A small glass jar with mosquito larvae standing on the tiled floor of a flooded bathroom, "
            "old white bathtub, standing water, moldy walls, window light, wide shot"
        ),
    },
    {
        "id": "aqua_bedroom",
        "out": "zones/aqua/bedroom",
        "seed": 3233,
        "prompt": (
            "A grey travel suitcase standing on the floor by the bed in a damp bedroom, "
            "unmade bed with blue blanket, blue walls, wooden floor, bedside lamp, wardrobe, wide shot"
        ),
    },
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 3311,
        "prompt": (
            "A small golden paperclip award trophy standing on a black pedestal, wide shot of an empty awards stage, "
            "red velvet curtains, spotlights, red carpet, golden confetti, dark hall"
        ),
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 3322,
        "prompt": (
            "A small golden retro microphone trophy on a shelf among boxes in a dim storage room, "
            "wooden crate, shelves with trophies, warm lamp light, wide shot"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 3411,
        "prompt": (
            "A white game controller lying on a low wooden table in a neon game room, "
            "big TV with game console, foosball table, sofa, tropical plants, purple and pink light, wide shot"
        ),
    },
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 3511,
        "prompt": (
            "A white birthday cake with a red heart on a plate on a coffee table, a white mug beside it, "
            "cozy living room, red sofa, heart balloons, warm light, wide shot"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
