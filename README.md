# WELOVEGAMES: Квартирный вопрос

Браузерный point-and-click квест (hidden-object) про канал WELOVEGAMES — работа для конкурса ИИ-работ к спецэфиру 30 декабря 2026.

Хаб — рабочий стол у окна в **WLG Universe**: наушники, кружка, консоль, монитор, лампа, роутер, клавиатура, цветок и блокнот. Четыре светящихся портала ведут в воспоминания канала:

| № | Локация | Экранов | Предметов | Артефакт |
|---|---------|---------|-----------|----------|
| 1 | Открытие нового аквапарка (29.07.2025) | 5 | 6 | Пропуск в «Новый аквапарк» |
| 2 | WLG AWARDS 2026 (19.12.2026) | 5 | 6 | Место в списке 67 гостей |
| 3 | Гавайская сходка (02.08.2026) | 5 | 6 | Цветок в петлицу |
| 4 | День рождения канала (26.05.2026, 14 лет) | 5 | 6 | Право задуть свечу |

Итого **20 экранов и 24 предмета**, 5 пасхалок в хаб-квартире, воспоминания при входе в каждую локацию и в каждой комнате, музей артефактов, архивные кадры из Telegram-канала (реальные фото — как пасхалки рядом с ИИ-сценами) и фоновая нейро-музыка. Все предметы, цитаты, воспоминания и треки — из открытых источников, разбор с ссылками на посты — в [`docs/research.md`](docs/research.md).

## Как играть

- Кликай по предметам на сцене (на телефоне — тапом). Нашёл — открывается карточка с названием и лором, предмет уходит в коллекцию.
- **Подсказка** подсвечивает оставшийся предмет в текущей комнате или подсказывает, в какую комнату перейти.
- Таймера нет. Прогресс сохраняется в `localStorage` (ключ `wlg-quest-v1`), можно закрыть вкладку и продолжить.
- **Фоновая музыка**: у хаба и каждой локации свой трек — фрагменты реальных нейро-песен канала (шортс «Дерзкие пиратские песни от нейросети» и песни от Suno AI из «Лучших моментов за июнь»). Треки зациклены, плавно сменяются при переходе и включаются после первого клика/нажатия клавиши (политика autoplay браузеров). Кнопка с динамиком выключает и музыку, и звуки.
- Собрал все предметы локации — открывается финал локации с артефактом и архивными фото. Собрал все четыре — финал «Эфир спасён» со статистикой и кнопкой «поделиться».
- Работает на ПК и телефоне (портрет и ландшафт), управление с клавиатуры: `Tab` / `Enter`, закрытие окон — `Esc`.

## Запуск и сборка

```bash
npm install
npm run dev        # локальная разработка (Vite)
npm test           # юнит-тесты логики (vitest)
npm run build      # tsc -b + vite build -> dist/
npm run preview    # предпросмотр собранной версии
```

Сборка использует `base: './'`, поэтому `dist/` можно положить в любую папку любого статического хостинга (GitHub Pages, Netlify, Vercel, Cloudflare Pages, свой сервер) — без серверной части и переменных окружения.

## Структура

```
index.html                  точка входа, meta/OG-теги
public/assets/hub.jpg       хаб-квартира
public/assets/zones/...     20 сцен (4 локации × 5 комнат)
public/assets/music/...     фоновые треки: фрагменты нейро-песен канала (mp3)
public/assets/archive/...   реальные фото из Telegram для пасхалок
src/game/data.ts            весь контент: локации, комнаты, предметы, лор, координаты
src/game/logic.ts           чистая логика (прогресс, подсказки, текст для шаринга)
src/game/storage.ts         сохранение в localStorage
src/game/sfx.ts             звуки на WebAudio (без файлов) — можно выключить в шапке
src/game/music.ts           фоновая музыка локаций (HTMLAudio, плавные переходы, mute)
src/game/types.ts           типы
src/components/             экраны и модальные окна (React)
src/hooks/useStageSize.ts   вписывание сцены 16:9 в любой экран
src/styles.css              тёмная кинематографичная тема, адаптив
tools/artgen/               пайплайн генерации сцен (SDXL + SDXL-Lightning LoRA локально)
tools/shots.mjs             smoke-тест и скриншоты в headless Chrome (playwright-core)
tools/live_check.mjs        smoke-тест опубликованной версии (живые ассеты и музыка)
tools/deploy_gh.ps1         публикация резервной копии на GitHub Pages
docs/research.md            факт-чек: посты-источники, цитаты, статусы предметов
```

## Как сделаны сцены

- Гибрид: 21 фон (хаб + 20 комнат) сгенерированы локально моделью **Stable Diffusion XL base + SDXL-Lightning 8-step LoRA** (fp16, `1024×576`, 8 шагов, guidance 1.5) по промптам из `tools/artgen/scenes_v6.py` (текущий набор, реэкспортируется в `scenes.py`; прошлые итерации — `scenes_v2.py`…`scenes_v5.py`) — реалистичные современные интерьеры под факты из постов.
- Ключевые предметы-улики добавлены векторными пропсами из `tools/props/src/*.svg` → PNG → `tools/artgen/composite_props.py` вклеивает их в сцену с тенью и контуром по координатам `tools/artgen/layout.json`.
- Хотспоты, кропы, порталы и пасхалки выставлены вручную в `tools/artgen/layout.json`, затем `apply_layout.py` переносит их в `src/game/data.ts`, `annotate.py` рисует разметку для проверки.
- Реальные фотографии из Telegram-канала (`@welovegames`, посты 31014, 36968, 36970, 37056, 38549, 39537) используются только в архивных блоках и как референсы — в сцены они не вклеиваются.
- Звук синтезируется через WebAudio, иконки — inline SVG, шрифты `Unbounded` и `Manrope` собраны локально через `@fontsource`.

Перегенерировать арт (нужны Python с torch + CUDA, `diffusers`, модели в `WLG_MODELS`):

```powershell
$env:PYTHONPATH='T:\wlg_art\pylibs'; $env:WLG_MODELS='G:\wlg_art\models'
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/generate.py            # всё, чего нет
node tools/props/render_props.mjs                                              # SVG-пропсы -> PNG
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/composite_props.py     # вклеить пропсы -> T:\wlg_art\final
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/postprocess.py         # PNG -> JPEG для public/assets + og.jpg
```

## Публикация

**Основная ссылка:** <https://happymilko.site/games/wlgquest/> — личный сайт автора (страница игры с `noindex, nofollow`, закрыта в `robots.txt` через `Disallow: /games/wlgquest/`, ссылок с главной и из `sitemap.xml` нет).

**Резервная копия:** <https://happymilko.github.io/wlg-quest/> — GitHub Pages (остаётся работать).

```powershell
npm run build
# 1) личный сайт: dist/ -> C:\Projects\site\games\wlgquest\ , затем deploy.ps1 (бэкап, scp, SHA-256, HTTP-проверки)
robocopy dist C:\Projects\site\games\wlgquest /MIR
powershell -ExecutionPolicy Bypass -File C:\Projects\site\deploy.ps1
# 2) резервная копия на GitHub Pages
powershell -ExecutionPolicy Bypass -File tools/deploy_gh.ps1 -SkipBuild -WithSource
# 3) smoke-тест живой версии
node tools/live_check.mjs
```

`tools/deploy_gh.ps1` пушит `dist/` в ветку `gh-pages` репозитория `wlg-quest` (авторизация — Git Credential Manager). В `C:\Projects\site\deploy.ps1` игра `games\wlgquest` добавлена в `$GameDirs`; каталоги для её ассетов создаются автоматически.

## Важно

Фанатский некоммерческий проект по мотивам канала [WELOVEGAMES](https://t.me/welovegames). Все шутки и лор — из открытых публикаций канала; никакого контента 18+, оскорблений или чужих персональных данных. Если Денис или команда канала захотят убрать или поправить какую-то формулировку/кадр — достаточно написать, поправим за минуту.
