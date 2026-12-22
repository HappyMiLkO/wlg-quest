"""Третья итерация: точечные попытки для сцен, где предметы так и не появились.

Запуск: generate.py --set scenes_v3 (см. generate.py).
Если и здесь не получится — соответствующие предметы добавляются векторными
пропсами (tools/artgen/props + composite_props.py).
"""
from scenes import NEG, STYLE  # noqa: F401

SCENES = [
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 2311,
        "prompt": (
            "A single giant golden paperclip standing on a red velvet pedestal in the center, close-up, "
            "awards ceremony stage, golden curtains, spotlights, golden confetti, dark hall"
        ),
    },
    {
        "id": "meetup_stage",
        "out": "zones/meetup/stage",
        "seed": 2433,
        "prompt": (
            "A red quiz buzzer button on a wooden table in the foreground and a straw hat on a bar stool behind it, "
            "tropical beach bar at sunset, palm leaves, lanterns, ocean view, no people"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 2444,
        "prompt": (
            "A white game controller lying on a wooden table in the foreground, close-up, neon game room with "
            "big TV and foosball table in the background, tropical plants, purple and pink light"
        ),
    },
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 2511,
        "prompt": (
            "A white birthday cake with a red heart and one lit candle on a round coffee table in the foreground, "
            "a white mug beside it, cozy living room, red sofa, heart balloons, warm light"
        ),
    },
    {
        "id": "birthday_balcony",
        "out": "zones/birthday/balcony",
        "seed": 2555,
        "prompt": (
            "An open greeting card with a red heart on a wooden table in the foreground, evening balcony, "
            "city lights, heart string lights, vase of flowers, blue hour, warm lantern"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
