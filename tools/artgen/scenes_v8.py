"""Восьмая итерация (v8): 22 комнаты вместо 30 — по 3–4 на локацию.

Каждая локация пересобрана под реальные помещения и факты из открытых источников:
  * «Аквапарк» — 4 комнаты: прихожая, ванная (одна ванна, обвал потолка, плесень),
    комната (мокрый монитор и кружка с сердцем), кухня (отчёт на английском).
  * WLG AWARDS — 4 комнаты: сцена, гримёрка, фойе (консольный столик со списком гостей
    и будильником), склад наград.
  * «Гавайская сходка» — 4 комнаты: вход (гирлянда на столе регистрации), главный зал
    (коробки ДОДО и соломенная шляпа на стойке), игровая зона (геймпад на тумбе под ТВ),
    лаунж (сложенная рубашка на диване и провод среди подарков).
  * «День рождения» — 3 комнаты: гостиная (рисунок на диване и неон на кирпичной стене),
    праздничный стол (торт, кружка, кексик), стена ностальгии (рамка на консоли).
  * «Стримхата» — 4 комнаты: прихожая (снеговик и сердце на ёлке), кухня (пряник и поднос
    с приборами в переднем плане), санузел (один унитаз, шапка на бачке), стрим-уголок
    (коврик для мыши на столе перед мониторами).
  * «Ретро-хата» — 3 комнаты: гостиная (картридж и свеча на журнальном столике у ТВ),
    ретро-компьютер (Diablo: Hellfire рядом с колонкой), библиотека (Клэймен на полке,
    том Кирандии среди книг, полосатый слоник на стопке книг).

Сцены генерируются «пустыми» (без людей), предметы вклеиваются фотореалистичными
пропсами (generate_props.py + composite_props.py + layout.json).

Запуск генерации только новых сцен:
  generate.py --set scenes_v8 --only aqua_hall,aqua_bath,... --force
"""

from scenes_v6 import NEG, STYLE  # noqa: F401
from scenes_v7 import SCENES as SCENES_V7

# Сцены, которые остаются без перегенерации (сырьё берётся из out6/out7).
KEEP_IDS = {
    "awards_stage",
    "awards_makeup",
    "birthday_living",
    "birthday_kitchen",
    "birthday_nostalgia",
    "stream_hall",
    "stream_kitchen",
    "retro_pc",
}

SCENES_BASE = [
    dict(scene) for scene in SCENES_V7 if scene["id"] == "hub" or scene["id"] in KEEP_IDS
]

NEW_SCENES = [
    # ------------------------------------------------------------- AQUA (4)
    {
        "id": "aqua_hall",
        "out": "zones/aqua/hall",
        "seed": 8211,
        "prompt": (
            "Modern apartment entryway flooded after a water leak, shallow standing water with reflections on "
            "beige tile floor, empty wet tile floor in foreground with puddles, wet doormat, damp lower walls "
            "with peeling wallpaper and dark tide marks, white shoe cabinet, round mirror, white front door, "
            "ceiling lamp, grey daylight, wide angle interior photograph"
        ),
        "negative": NEG + ", slippers, shoes, person, people",
    },
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 8225,
        "prompt": (
            "Ruined flooded bathroom, big hole in the ceiling with exposed pipes and hanging wires, plaster rubble on "
            "the tiled floor, ONE white bathtub on the left, small sink and mirror on the right, black mold on white "
            "tiled walls, standing water, cold daylight"
        ),
        "negative": NEG + ", toilet, bidet, urinal, two bathtubs, double bathtub, two sinks, double sink, twin sinks, jacuzzi",
    },
    {
        "id": "aqua_room",
        "out": "zones/aqua/room",
        "seed": 8233,
        "prompt": (
            "Modern apartment room after a water leak, wooden desk by a window, black desktop computer monitor "
            "covered with water droplets and wet streaks, wet keyboard and mouse, small puddles on the wooden "
            "desktop, office chair, shelves on grey wall, damp patches and peeling paint on wall, grey daylight, "
            "realistic interior photograph"
        ),
        "negative": NEG + ", laptop, dry desk, clean desk",
    },
    {
        "id": "aqua_kitchen",
        "out": "zones/aqua/kitchen",
        "seed": 8255,
        "prompt": (
            "Modern white apartment kitchen after a water leak, white cabinets, sink, small wooden dining table "
            "in foreground with scattered paper documents and folders, damp stains and peeling paint on ceiling "
            "and wall near window, plastic bucket on tiled floor, grey daylight, realistic interior photograph"
        ),
        "negative": NEG + ", slippers, shoes",
    },
    # ----------------------------------------------------------- AWARDS (4)
    {
        "id": "awards_foyer",
        "out": "zones/awards/foyer",
        "seed": 8347,
        "prompt": (
            "Awards ceremony foyer, long empty dark wooden console table in the center foreground against a black "
            "paneled wall, gold framed posters above, red carpet on marble floor, warm lamps, elegant interior"
        ),
        "negative": NEG + ", side tables, chairs, crowd, mirrors, round medallion",
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 8356,
        "prompt": (
            "Awards storage room, shelves full of gold trophies and cardboard boxes in the background, empty wooden "
            "workbench across the bottom foreground, warm lamp light, dark walls"
        ),
        "negative": NEG + ", two workbenches, people, hands",
    },
    # ----------------------------------------------------------- MEETUP (4)
    {
        "id": "meetup_entrance",
        "out": "zones/meetup/entrance",
        "seed": 8411,
        "prompt": (
            "Event hall entrance in Moscow, exposed red brick walls, registration desk in foreground with open "
            "laptop and papers, tropical palm leaves, orange and pink balloons, string lights, warm lamps, "
            "evening window, realistic interior photograph"
        ),
        "negative": NEG + ", wreath, neon sign",
    },
    {
        "id": "meetup_hall",
        "out": "zones/meetup/hall",
        "seed": 8422,
        "prompt": (
            "Loft event hall in Moscow, exposed red brick walls, long wooden banquet tables with paper cups and "
            "plates, tropical plants and palm leaves, small wooden stage podium with a bar stool near the brick "
            "wall, warm lamps, big windows with evening city, realistic interior photograph"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 8444,
        "prompt": (
            "Loft game zone, foosball table on the left, television on a stand with a game console on the right, "
            "yellow armchair, exposed brick walls, warm lamps, tropical garlands, small round wooden coffee table "
            "in foreground, realistic interior photograph"
        ),
    },
    {
        "id": "meetup_lounge",
        "out": "zones/meetup/lounge",
        "seed": 8455,
        "prompt": (
            "Event lounge, grey sofa, prize table in foreground with wrapped gift boxes and ribbons, clothes rack "
            "with shirts on the left, silver and orange balloons, exposed red brick wall, warm lamps, tropical "
            "leaves, realistic interior photograph"
        ),
    },
    # ------------------------------------------------------- STREAM (4)
    {
        "id": "stream_bath",
        "out": "zones/stream/bath",
        "seed": 8144,
        "prompt": (
            "Small cozy bathroom with a single white wall-hung toilet in the center, black cistern lid, red and "
            "white striped rug on the floor, white tiles and red brick wall, toilet paper holder, dark pipe, "
            "warm lamp light, realistic interior photograph"
        ),
        "negative": NEG + ", two toilets, second toilet, duplicate toilet, bidet, urinal, sink, person",
    },
    {
        "id": "stream_desk",
        "out": "zones/stream/desk",
        "seed": 8155,
        "prompt": (
            "Streamer desk corner in a loft, black wooden desk, computer monitor in center, microphone on boom "
            "arm, one black keyboard, one black mouse, clear dark desk surface in foreground, small Christmas "
            "tree, shelves with figures, brick wall, Christmas garland, warm lamp light, realistic interior "
            "photograph"
        ),
        "negative": NEG + ", two keyboards, two mice, laptop",
    },
    # -------------------------------------------------------- RETRO (3)
    {
        "id": "retro_living",
        "out": "zones/retro/living",
        "seed": 8212,
        "prompt": (
            "Cozy 1990s living room, big old CRT television on a wooden TV stand, orange sofa, empty wooden coffee "
            "table in the foreground, patterned rug, New Year tinsel garland, snowy window, warm lamp light"
        ),
        "negative": NEG + ", modern tv, flat screen tv, laptop",
    },
    {
        "id": "retro_shelf",
        "out": "zones/retro/shelf",
        "seed": 8255,
        "prompt": (
            "Retro room, tall wooden bookshelf full of books and old big-box PC games on the right, large vintage "
            "wooden speaker on the left, small wooden side table on the left, big window with winter light, "
            "armchair, warm lamp, realistic interior photograph"
        ),
        "negative": NEG + ", modern computer, laptop",
    },
]

SCENES = SCENES_BASE + [
    {**scene, "prompt": f"{scene['prompt']}. {STYLE}"} for scene in NEW_SCENES
]
