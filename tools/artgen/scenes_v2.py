"""Промпты второй итерации: те сцены, где в первой генерации не появился нужный предмет.

Тот же STYLE и ограничения (≤77 CLIP-токенов). Главный предмет вынесен в начало
и описан крупно, в ближнем плане. Генерация: --set scenes_v2 (см. generate.py).
"""
from scenes import NEG, STYLE  # noqa: F401

SCENES = [
    {
        "id": "hub",
        "out": "hub",
        "seed": 1101,
        "prompt": (
            "Streamer desk at night, three monitors: left shows game feed, center shows snowy mountains at sunset, right shows chat, "
            "red mug with white heart, gamepad, open notebook, figurines and lamp on shelf, red and blue neon light"
        ),
    },
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 1222,
        "prompt": (
            "A large glass jar full of water with mosquito larvae floating, in the foreground of a flooded bathroom, "
            "old white bathtub, standing water on the floor, moldy walls, window light"
        ),
    },
    {
        "id": "aqua_room",
        "out": "zones/aqua/room",
        "seed": 1233,
        "prompt": (
            "A wet black computer monitor lying in a puddle in the foreground, flooded streamer room, "
            "desk with keyboard, a glass ashtray full of rainwater, lamp, tangled cables, rainy window"
        ),
    },
    {
        "id": "aqua_bedroom",
        "out": "zones/aqua/bedroom",
        "seed": 1244,
        "prompt": (
            "A large dark-blue travel suitcase with stickers standing upright in the foreground of a damp bedroom, "
            "unmade bed with blue blanket, wooden floor, blue walls, bedside lamp, wardrobe, grey window light"
        ),
    },
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 1311,
        "prompt": (
            "A giant shiny golden paperclip sculpture on a black pedestal in the foreground, glamorous art-deco awards stage, "
            "golden curtains, spotlights, red carpet, golden confetti, star backdrop, dark hall"
        ),
    },
    {
        "id": "awards_makeup",
        "out": "zones/awards/makeup",
        "seed": 1333,
        "prompt": (
            "A golden trophy shaped like a computer arrow cursor on a wooden vanity table in the foreground, "
            "big mirror with glowing bulbs, makeup brushes, art-deco dressing room, clothes rack, script papers, warm light"
        ),
    },
    {
        "id": "awards_foyer",
        "out": "zones/awards/foyer",
        "seed": 1344,
        "prompt": (
            "A shiny golden alarm clock with two bells on a small round table in the foreground, red carpet theater foyer, "
            "red velvet curtains, golden stanchions, marble floor, glowing wall sconces, potted palms"
        ),
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 1355,
        "prompt": (
            "A golden retro microphone trophy standing next to a large golden key with a house-shaped bow on a wooden crate in the foreground, "
            "dim storage room with shelves of trophies and boxes, warm lamp light"
        ),
    },
    {
        "id": "meetup_hall",
        "out": "zones/meetup/hall",
        "seed": 1422,
        "prompt": (
            "A tall stack of six orange-red pizza boxes on a wooden table in the foreground, Hawaiian party hall, "
            "tiki torches, paper lanterns, palm leaves, string lights, long tables, ocean view at night, no people"
        ),
    },
    {
        "id": "meetup_stage",
        "out": "zones/meetup/stage",
        "seed": 1433,
        "prompt": (
            "A red quiz buzzer button on a small table in the foreground, a straw hat on a bar stool on the left, "
            "tropical party stage with sunset beach backdrop, flower garlands, palm leaves, spotlights, bar stools, no people"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 1444,
        "prompt": (
            "A white and black wireless game controller on a small table in the foreground, Hawaiian party game room, "
            "foosball table, big TV with game console, sofa, neon lights, tropical plants, no people"
        ),
    },
    {
        "id": "meetup_lounge",
        "out": "zones/meetup/lounge",
        "seed": 1455,
        "prompt": (
            "A bright turquoise Hawaiian shirt with large flowers hanging on a wooden clothes rack in the foreground, "
            "tropical party lounge, teal sofa, palm plants, warm lanterns, ocean view, no people"
        ),
    },
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 1511,
        "prompt": (
            "A white birthday cake topped with a red heart on a round coffee table in the foreground, "
            "a tall white mug with colorful cartoon characters beside it, festive living room, red sofas, heart balloons, garlands, warm light"
        ),
    },
    {
        "id": "birthday_balcony",
        "out": "zones/birthday/balcony",
        "seed": 1555,
        "prompt": (
            "An open greeting card with a red heart standing on a round table in the foreground, evening balcony, "
            "city lights, blue hour sky, string lights, potted flowers, chair, warm lantern"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
