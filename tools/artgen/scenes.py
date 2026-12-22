"""Промпты и сиды для генерации всех сцен игры (SDXL + SDXL-Lightning LoRA).

ВАЖНО: CLIP у SDXL понимает только 77 токенов (включая BOS/EOS), лишнее молча
обрезается. Поэтому каждый промпт — короткое описание сцены (≤60 токенов) плюс
общий стилевой хвост STYLE. Проверка: python tools/artgen/check_prompts.py

Координаты хотспотов в src/game/data.ts выставлены по результатам просмотра
сгенерированных сцен (см. tools/scene-map.md).
"""

STYLE = "digital painting, hidden-object game scene, wide shot, cinematic lighting"

NEG = (
    "text, letters, watermark, signature, logo, ui, blurry, lowres, jpeg artifacts, deformed, "
    "bad anatomy, people, person, hands, frame, border, split image, collage, cartoon, anime, "
    "oversaturated, ugly, duplicate objects"
)

HUB = (
    "Streamer desk at night in red neon light, three glowing monitors, the big center monitor shows snowy mountains at sunset, "
    "red mug with white heart, black gamepad, open notebook, figurines on shelf"
)

SCENES = [
    # ------------------------------------------------------------------ HUB
    {"id": "hub", "out": "hub", "seed": 101, "prompt": HUB},
    # ------------------------------------------------------------- AQUA (1)
    {
        "id": "aqua_hall",
        "out": "zones/aqua/hall",
        "seed": 211,
        "prompt": (
            "Flooded apartment hallway, moldy wallpaper, puddles on laminate floor, a bright orange lifebuoy swim ring hanging on the left wall, "
            "shoe cabinet, coat rack, mop and bucket, grey evening light"
        ),
    },
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 222,
        "prompt": (
            "Flooded bathroom, collapsed ceiling with plaster debris and hanging wires, moldy tiles, standing water, old white bathtub, "
            "in the right foreground a clear glass jar full of water and mosquito larvae, cold daylight"
        ),
    },
    {
        "id": "aqua_room",
        "out": "zones/aqua/room",
        "seed": 233,
        "prompt": (
            "Flooded streamer room, puddles on wooden floor, a wet black computer monitor lying in water on the left, "
            "glass ashtray full of rainwater on a desk with keyboard and lamp, damp shelves, tangled cables, grey window light"
        ),
    },
    {
        "id": "aqua_bedroom",
        "out": "zones/aqua/bedroom",
        "seed": 244,
        "prompt": (
            "Half-flooded bedroom, damp unmade bed, mold stains on wallpaper, wet carpet, grey rainy window, "
            "in the right foreground a large dark-blue travel suitcase standing upright with stickers, wooden wardrobe"
        ),
    },
    {
        "id": "aqua_kitchen",
        "out": "zones/aqua/kitchen",
        "seed": 255,
        "prompt": (
            "Small flooded kitchen, water on linoleum floor, sink, kettle, in the center a kitchen table with handwritten paper sheets "
            "and an open notebook letter, warm small lamp, cup of tea, grey window light"
        ),
    },
    # ----------------------------------------------------------- AWARDS (2)
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 311,
        "prompt": (
            "Glamorous art-deco awards stage, golden curtains, spotlights, star backdrop, podium, red carpet, golden confetti, "
            "on the right a golden trophy shaped like a giant paperclip on a black stand, dark hall"
        ),
    },
    {
        "id": "awards_backstage",
        "out": "zones/awards/backstage",
        "seed": 322,
        "prompt": (
            "Backstage corridor behind an awards stage, coiled cables, lighting trusses, road cases, glowing makeup mirror, clothes rack with suits, "
            "on a small table on the left a paper scroll list on a clipboard, dim warm light"
        ),
    },
    {
        "id": "awards_makeup",
        "out": "zones/awards/makeup",
        "seed": 333,
        "prompt": (
            "Awards show dressing room, wooden vanity table, big mirror with glowing bulbs, makeup brushes, script papers, microphone, "
            "tuxedo on a hanger, on the right a small golden trophy shaped like a cursor arrow, art-deco wallpaper"
        ),
    },
    {
        "id": "awards_foyer",
        "out": "zones/awards/foyer",
        "seed": 344,
        "prompt": (
            "Red carpet foyer of an art-deco theater, velvet ropes, golden stanchions, wall sconces, marble floor, empty photographer tripods, "
            "potted palms, a console table in the center with a golden alarm clock trophy with two bells"
        ),
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 355,
        "prompt": (
            "Dim storage room full of awards, metal shelves, wooden crates, spare trophies, pendant lamp, on the left shelf a golden retro microphone trophy, "
            "on a crate on the right a large golden key with a house-shaped bow"
        ),
    },
    # ----------------------------------------------------------- MEETUP (3)
    {
        "id": "meetup_entrance",
        "out": "zones/meetup/entrance",
        "seed": 411,
        "prompt": (
            "Hawaiian fan party entrance, wooden arch with tropical flower garlands, palm leaves, surfboard, string lights, sunset backdrop, "
            "registration table with a bright orange and pink flower lei, paper cups, no people"
        ),
    },
    {
        "id": "meetup_hall",
        "out": "zones/meetup/hall",
        "seed": 422,
        "prompt": (
            "Hawaiian party hall, long wooden tables with cups and lemonade bottles, tiki torches, paper pineapples, palm garlands, string lights, "
            "on the right table a tall stack of six orange-red pizza boxes, no people"
        ),
    },
    {
        "id": "meetup_stage",
        "out": "zones/meetup/stage",
        "seed": 433,
        "prompt": (
            "Hawaiian party stage, big screen showing tropical beach, podium, speakers, flower garlands, palm leaves, spotlights, "
            "straw hat on a stool on the left, red quiz buzzer button on a table in the foreground, no people"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 444,
        "prompt": (
            "Hawaiian party game zone, foosball table on the left, big TV with game console, bean bags, neon glow, tropical garlands, balloons, "
            "on a small table in the foreground a white and black game controller, no people"
        ),
    },
    {
        "id": "meetup_lounge",
        "out": "zones/meetup/lounge",
        "seed": 455,
        "prompt": (
            "Hawaiian party lounge, soft sofa, prize table with wrapped gifts, raffle drum, fake palm tree, warm lamps, hibiscus garlands, "
            "in the left foreground a bright turquoise Hawaiian shirt with large flowers on a hanger, no people"
        ),
    },
    # --------------------------------------------------------- BIRTHDAY (4)
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 511,
        "prompt": (
            "Cozy festive living room, red and gold balloons, paper garlands, TV on the wall, wooden table with a white birthday cake "
            "topped with a red heart and one lit candle, a tall white mug with colorful cartoon characters"
        ),
    },
    {
        "id": "birthday_nostalgia",
        "out": "zones/birthday/nostalgia",
        "seed": 522,
        "prompt": (
            "Nostalgia wall in a streamer apartment, many framed photos and old posters, shelves with retro game consoles, old CRT TV, vintage camera, "
            "on a wooden shelf on the upper right an old audio cassette tape in a clear case, warm light"
        ),
    },
    {
        "id": "birthday_hallway",
        "out": "zones/birthday/hallway",
        "seed": 533,
        "prompt": (
            "Apartment hallway filled with cardboard parcels, gifts, balloons, envelopes, coat rack, warm ceiling lamp, "
            "in the left foreground a large cardboard parcel box tied with a pink ribbon and a red heart sticker, no people"
        ),
    },
    {
        "id": "birthday_gifts",
        "out": "zones/birthday/gifts",
        "seed": 544,
        "prompt": (
            "Cozy room with opened gift boxes, wrapping paper, plush toys, mugs, figurines, balloons, garlands, "
            "small wooden table on the right with a cupcake with green frosting and a tiny toy sword pick, no people"
        ),
    },
    {
        "id": "birthday_balcony",
        "out": "zones/birthday/balcony",
        "seed": 555,
        "prompt": (
            "Evening balcony with panoramic city lights, glass railing, small round table with two chairs, plaid blanket, string lights, "
            "potted flowers, blue hour sky, on the table an open greeting card with a red heart"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
