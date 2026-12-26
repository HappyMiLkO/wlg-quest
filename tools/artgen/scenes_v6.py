"""Шестая итерация: реалистичные современные интерьеры под факты из открытых источников.

Сцены генерируются «пустыми» (без людей), а ключевые предметы-улики вклеиваются
векторными пропсами (composite_props.py + layout.json), поэтому масштаб и место
каждого предмета контролируются вручную.

Запуск: generate.py --set scenes_v6
"""

STYLE = "realistic interior photograph, 35mm, natural light, sharp focus, no people"

NEG = (
    "text, letters, watermark, signature, logo, ui, blurry, lowres, jpeg artifacts, deformed, bad anatomy, "
    "people, person, hands, frame, border, split image, collage, cartoon, anime, illustration, painting, "
    "fantasy, oversized objects, duplicate objects, neon, red light"
)

SCENES = [
    # ------------------------------------------------------------------ HUB
    {
        "id": "hub",
        "out": "hub",
        "seed": 6566,
        "prompt": (
            "Streamer corner in a loft apartment, wooden desk with monitor, microphone, headphones, white mug, "
            "mouse, wifi router, bookshelf with framed drawings and collectible figures, cardboard boxes, "
            "textured grey wall, large window, warm lamp"
        ),
    },
    # ------------------------------------------------------------- AQUA (1)
    {
        "id": "aqua_hall",
        "out": "zones/aqua/hall",
        "seed": 6211,
        "prompt": (
            "Modern apartment entryway after a water leak, wet reflective tile floor, puddles, wet doormat, "
            "damp peeling wallpaper near floor, shoe cabinet, mirror, open door, ceiling lamp, daylight"
        ),
    },
    {
        "id": "aqua_bath",
        "out": "zones/aqua/bath",
        "seed": 6222,
        "prompt": (
            "Modern apartment bathroom, white tiles, bathtub, sink, mirror, collapsed ceiling with plaster debris "
            "and hanging wires, mold on walls, standing water on floor, cold daylight"
        ),
    },
    {
        "id": "aqua_room",
        "out": "zones/aqua/room",
        "seed": 6233,
        "prompt": (
            "Modern apartment room, light wood desk by window, black computer monitor with water stains, "
            "keyboard, mouse, office chair, shelves, damp patches on wall, grey daylight"
        ),
    },
    {
        "id": "aqua_bedroom",
        "out": "zones/aqua/bedroom",
        "seed": 6244,
        "prompt": (
            "Modern apartment bedroom after a water leak, unmade bed, white wardrobe, window with Dubai towers, "
            "wall with dark mold stains, damp peeling wallpaper, wet wooden floor, grey daylight"
        ),
    },
    {
        "id": "aqua_kitchen",
        "out": "zones/aqua/kitchen",
        "seed": 6255,
        "prompt": (
            "Modern white apartment kitchen, cabinets, sink, kettle, small wooden dining table in the center, "
            "chair, bright daylight, damp stains near window"
        ),
    },
    # ----------------------------------------------------------- AWARDS (2)
    {
        "id": "awards_stage",
        "out": "zones/awards/stage",
        "seed": 6311,
        "prompt": (
            "Modern awards show stage, huge dark burgundy velvet curtain backdrop, large gold trophy on "
            "round black pedestal in center, spotlights, red carpet steps, gold confetti, dark hall"
        ),
    },
    {
        "id": "awards_backstage",
        "out": "zones/awards/backstage",
        "seed": 6322,
        "prompt": (
            "Theater backstage corridor, black curtains, coiled cables, lighting trusses, road cases, "
            "small wooden table with papers, dim warm light"
        ),
    },
    {
        "id": "awards_makeup",
        "out": "zones/awards/makeup",
        "seed": 6333,
        "prompt": (
            "Dressing room, wooden vanity table with mirror and glowing bulbs, makeup brushes, script papers, "
            "tuxedo on clothes rack, dark red wallpaper, warm light"
        ),
    },
    {
        "id": "awards_foyer",
        "out": "zones/awards/foyer",
        "seed": 6344,
        "prompt": (
            "Modern theater lobby before an awards show, dark burgundy walls, gold trim, red carpet, "
            "wooden reception desk, velvet ropes, framed posters, marble floor, warm spotlights"
        ),
    },
    {
        "id": "awards_vault",
        "out": "zones/awards/vault",
        "seed": 6355,
        "prompt": (
            "Backstage storage room, metal shelves with boxes and crates, long wooden table in foreground, "
            "warm lamp light, dark walls"
        ),
    },
    # ----------------------------------------------------------- MEETUP (3)
    {
        "id": "meetup_entrance",
        "out": "zones/meetup/entrance",
        "seed": 6411,
        "prompt": (
            "Event hall entrance in Moscow, exposed brick wall, registration table, tropical leaf decorations, "
            "pink and orange backdrop panel, string lights, window with evening city"
        ),
    },
    {
        "id": "meetup_hall",
        "out": "zones/meetup/hall",
        "seed": 6422,
        "prompt": (
            "Loft event hall in Moscow, exposed brick walls, long wooden tables with paper cups and plates, "
            "tropical leaf decorations, warm lamps, big windows with evening city"
        ),
    },
    {
        "id": "meetup_stage",
        "out": "zones/meetup/stage",
        "seed": 6433,
        "prompt": (
            "Small event stage, exposed brick wall, large projection screen showing tropical beach and heart pizza, "
            "speakers, microphone stand, tropical leaves, wooden stool in foreground, warm spotlights"
        ),
    },
    {
        "id": "meetup_playzone",
        "out": "zones/meetup/playzone",
        "seed": 6444,
        "prompt": (
            "Loft game zone, foosball table on the left, TV on stand with game console, bean bags, "
            "brick wall, warm lamps, tropical garlands, small table in foreground"
        ),
    },
    {
        "id": "meetup_lounge",
        "out": "zones/meetup/lounge",
        "seed": 6455,
        "prompt": (
            "Event lounge, grey sofa, prize table with wrapped gifts, balloons, exposed brick wall, "
            "warm lamps, tropical leaves, clothes rack on the left"
        ),
    },
    # --------------------------------------------------------- BIRTHDAY (4)
    {
        "id": "birthday_living",
        "out": "zones/birthday/living",
        "seed": 6511,
        "prompt": (
            "Cozy loft living room, brick wall, brown leather sofa, wooden staircase with wrought iron railing, "
            "balloons, wooden floor, warm evening light, brick wall above sofa"
        ),
    },
    {
        "id": "birthday_kitchen",
        "out": "zones/birthday/kitchen",
        "seed": 6522,
        "prompt": (
            "Loft kitchen, orange cabinets, brick wall, wooden dining table in foreground with white tablecloth, "
            "plates, glasses, warm evening light"
        ),
    },
    {
        "id": "birthday_gifts",
        "out": "zones/birthday/gifts",
        "seed": 6533,
        "prompt": (
            "Loft party table with wrapped gift boxes and ribbons, balloons, wooden floor, brick wall, "
            "small wooden side table in foreground, warm lamp"
        ),
    },
    {
        "id": "birthday_stream",
        "out": "zones/birthday/stream",
        "seed": 6544,
        "prompt": (
            "Streamer corner in a loft, desk with monitor showing old game recording, microphone, "
            "shelf with framed drawings, brick wall, warm lamp"
        ),
    },
    {
        "id": "birthday_nostalgia",
        "out": "zones/birthday/nostalgia",
        "seed": 6555,
        "prompt": (
            "Loft mezzanine wall above wooden staircase, many framed old photos and game posters on brick wall, "
            "shelves with retro consoles, small Christmas tree with lights, warm lamps, wooden desk"
        ),
    },
]

for _scene in SCENES:
    _scene["prompt"] = f"{_scene['prompt']}. {STYLE}"
