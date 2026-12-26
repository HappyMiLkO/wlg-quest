"""Седьмая итерация (v7): две новые локации по фактам из открытых источников.

  * «Новогодняя стримхата» — стримхата «В гостях у деда» (10–14 декабря 2025):
    Telegram-посты 33784–33927, фото 33805 (приборы), 33811 (интерьер, ёлка, коврик,
    стикер «Я БРЕВНО», унитаз-снеговик с шапкой Санты).
  * «Ретро-хата» — министримхата «Вперёд в прошлое» (2–12 января 2026):
    Telegram-посты 34266–34374, постеры дней 34268/34273/34279/34283/34361.

Сцены генерируются «пустыми» (без людей), предметы-улики вклеиваются векторными
пропсами (composite_props.py + layout.json). Базовые 21 сцена v6 берутся как есть.

Запуск генерации только новых сцен:
  generate.py --set scenes_v7 --only stream_hall,stream_living,... --force
"""

from scenes_v6 import NEG, SCENES as SCENES_V6, STYLE  # noqa: F401

NEW_SCENES = [
    # ------------------------------------------- НОВОГОДНЯЯ СТРИМХАТА (5)
    {
        "id": "stream_hall",
        "out": "zones/stream/hall",
        "seed": 7111,
        "prompt": (
            "Cozy loft entryway decorated for New Year, wooden shoe cabinet, coat rack with winter jackets, "
            "front door, wrapped gifts under small Christmas tree, fir garland, string lights, brick wall, warm lamp"
        ),
    },
    {
        "id": "stream_living",
        "out": "zones/stream/living",
        "seed": 7122,
        "prompt": (
            "Cozy loft living room with decorated Christmas tree on black shelf, brick wall, glowing red heart neon, "
            "armchair, low wooden table with pine branches, warm red and green LED lights, window with snowy evening"
        ),
    },
    {
        "id": "stream_kitchen",
        "out": "zones/stream/kitchen",
        "seed": 7133,
        "prompt": (
            "Cozy home kitchen at New Year, light cabinets, wooden counter, oven, baking tray with cookies, "
            "wooden table in foreground, tinsel garland, kettle, cutting board, warm lamp light, evening"
        ),
    },
    {
        "id": "stream_bath",
        "out": "zones/stream/bath",
        "seed": 7144,
        "prompt": (
            "Small cozy bathroom, white wall-hung toilet, snowman face on toilet lid, red and white striped rug "
            "on floor, brick wall, toilet paper holder, dark pipe, warm lamp light"
        ),
    },
    {
        "id": "stream_desk",
        "out": "zones/stream/desk",
        "seed": 7155,
        "prompt": (
            "Streamer desk corner in loft, black desk, monitor, microphone on boom arm, keyboard, mouse pad, "
            "small drawer unit with board games, shelves with figures, brick wall, Christmas garland, warm lamp"
        ),
    },
    # ------------------------------------------------------- РЕТРО-ХАТА (6)
    {
        "id": "retro_living",
        "out": "zones/retro/living",
        "seed": 7211,
        "prompt": (
            "Cozy nineties apartment living room, CRT television on wooden cabinet, retro game console, VHS player, "
            "patterned rug on wall, sofa, New Year tinsel garland, snowy window, warm lamp light"
        ),
    },
    {
        "id": "retro_pc",
        "out": "zones/retro/pc",
        "seed": 7222,
        "prompt": (
            "Retro computer corner, beige CRT monitor on wooden desk, old beige PC tower, keyboard, joystick, "
            "CD cases, dim warm desk lamp, dark room, window with snow, posters on wall"
        ),
    },
    {
        "id": "retro_kitchen",
        "out": "zones/retro/kitchen",
        "seed": 7233,
        "prompt": (
            "Cozy old apartment kitchen, wooden table in center with tablecloth, cups, electric kettle, tea, "
            "white fridge, gas stove, window with snow, warm lamp, tinsel"
        ),
    },
    {
        "id": "retro_night",
        "out": "zones/retro/night",
        "seed": 7244,
        "prompt": (
            "Cozy room at night, snow falling outside large window, city lights, sofa with plaid blanket, "
            "warm floor lamp, old television off, book on small table, dark blue winter evening"
        ),
    },
    {
        "id": "retro_shelf",
        "out": "zones/retro/shelf",
        "seed": 7255,
        "prompt": (
            "Retro gaming shelf, tall wooden shelving with old big-box PC games, CD cases, cassettes, retro joystick, "
            "small CRT television, speakers, armchair, warm lamp light"
        ),
    },
]

SCENES = list(SCENES_V6) + [
    {**scene, "prompt": f"{scene['prompt']}. {STYLE}"} for scene in NEW_SCENES
]
