# WELOVEGAMES: Квартирный вопрос

Браузерный point-and-click квест (hidden-object) про канал WELOVEGAMES — работа для конкурса ИИ-работ к спецэфиру 30 декабря 2026.

Хаб — реальное рабочее место стримера из [поста 39531](https://t.me/welovegames/39531) (18.12.2026) в **WLG Universe**: три монитора (игра, чат и события), полка с рисунками и фигурками, клавиатура, красная кружка с сердцем, геймпад, блокнот и смартфон (5 пасхалок) и шесть светящихся порталов в воспоминания канала:

| № | Локация | Дата | Экранов | Предметов | Артефакт |
|---|---------|------|---------|-----------|----------|
| 1 | «Открытие нового аквапарка» | 29.07.2025 | 4 | 6 | Пропуск в «Новый аквапарк» |
| 2 | WLG AWARDS 2026 | 19.12.2026 | 4 | 6 | Место в списке 67 гостей |
| 3 | Гавайская сходка | 02.08.2026 | 4 | 6 | Цветок в петлицу |
| 4 | День рождения канала (14 лет) | 26.05.2026 | 3 | 6 | Право задуть свечу |
| 5 | Новогодняя стримхата «В гостях у деда» | 10–14.12.2025 | 4 | 6 | Гирлянда со стримхаты |
| 6 | Ретро-министримхата «Вперёд в прошлое» | 2–11.01.2026 | 3 | 6 | Кассета «Вперёд в прошлое» |

Итого **6 локаций, 22 комнаты и 36 предметов** (по 3–4 комнаты и 6 предметов на локацию), 5 пасхалок на рабочем месте из WLG Universe, воспоминания при входе в каждую локацию и в каждой комнате, музей артефактов, архивные кадры из Telegram-канала (реальные фото — как пасхалки рядом с ИИ-сценами), таблица лидеров с ником игрока и разнообразный звук. Все предметы, цитаты и воспоминания — из открытых источников, разбор со ссылками на посты — в [`docs/research.md`](docs/research.md).

## Как играть

- При входе обязательно окно ввода никнейма (2–20 символов): ник виден в таблице лидеров. Сменить его можно на титульном экране.
- Кликай по предметам на сцене (на телефоне — тапом). Нашёл — открывается карточка с названием и лором, предмет уходит в коллекцию.
- **Подсказка** подсвечивает оставшийся предмет в текущей комнате или подсказывает, в какую комнату перейти. Подсказки и промахи попадают в статистику забега.
- Таймера нет. Прогресс сохраняется в `localStorage` (ключ `wlg-quest-v1`), можно закрыть вкладку и продолжить.
- **Таблица лидеров**: после полного прохождения (36/36) время, подсказки и промахи уходят в общий зачёт на `happymilko.site` (PHP API `public/api/leaderboard.php`, JSON хранится на хостинге сайта вне веб-корня). В таблице один лучший забег на ник: переигровка обновляет результат, только если он лучше. Таблица открывается с титульного экрана, из шапки и с финала. На зеркале GitHub Pages она берёт тот же общий зачёт с `happymilko.site` (CORS). Если сервер недоступен, результат сохраняется в локальной таблице этого браузера (`wlg-quest-leaderboard-v1`) и автоматически досылается при следующем открытии таблицы.
- **Звук**: у титула, хаба и каждой локации своя музыка — 5 фрагментов реальных нейро-песен канала (Suno AI) и 3 оригинальные инструментальные темы, написанные специально для игры (не треки канала). Плюс 7 эмбиент-подложек комнат и 13 синтезированных SFX на WebAudio — звук не сводится к нарезкам из клипов. Кнопка с динамиком выключает всё разом.
- Собрал все предметы локации — финал локации с артефактом и архивными фото. Собрал все шесть — финал «Эфир спасён» со статистикой, отправкой результата и кнопкой «поделиться».
- Работает на ПК и телефоне (портрет и ландшафт), управление с клавиатуры: `Tab` / `Enter`, закрытие окон — `Esc`.

## Запуск и сборка

```bash
npm install
npm run dev        # локальная разработка (Vite)
npm test           # юнит-тесты логики (vitest)
npm run build      # tsc -b + vite build -> dist/
npm run preview    # предпросмотр собранной версии
```

Сборка использует `base: './'`, поэтому `dist/` можно положить в любую папку статического хостинга. Для общей таблицы лидеров нужен PHP 8.1+ на том же домене: `api/leaderboard.php` хранит JSON в `dirname(__DIR__, 5) . '/private/wlgquest/leaderboard.json'` (на `happymilko.site` это `/var/www/u3675425/data/private/wlgquest/leaderboard.json`, вне веб-корня; туда же — файлы лимита запросов). Без PHP игра работает, лидерборд переходит на локальный зачёт. API отдаёт CORS-заголовки для `https://happymilko.github.io` и локальной разработки, поэтому зеркало на GitHub Pages использует тот же общий зачёт; сам `.php` в `gh-pages` не публикуется.

## Структура

```
index.html                       точка входа, meta/OG-теги (6 локаций, 36 предметов)
public/assets/hub.jpg            хаб — реальное рабочее место WLG Universe (пост 39531)
public/assets/zones/...          22 сцены (6 локаций × 3–4 комнаты)
public/assets/music/...          8 треков: 5 фрагментов нейро-песен канала + 3 оригинальные темы (mp3)
public/assets/archive/...        реальные фото из Telegram для пасхалок (stream-*, retro-* и др.)
public/api/leaderboard.php       PHP API таблицы лидеров (GET топ-50, POST с валидацией, лучший результат на ник, лимит запросов, CORS для зеркала)
src/game/data.ts                 весь контент: локации, комнаты, предметы, лор, координаты, музыка
src/game/logic.ts                чистая логика (прогресс, подсказки, ник, лидерборд, шаринг)
src/game/leaderboard.ts          клиент таблицы лидеров: PHP API (с зеркала — абсолютный URL), офлайн-очередь и локальный fallback
src/game/storage.ts              сохранение в localStorage (wlg-quest-v1)
src/game/sfx.ts                  13 SFX + 7 эмбиент-подложек на WebAudio (без внешних файлов)
src/game/music.ts                фоновая музыка (HTMLAudio, плавные переходы, mute)
src/game/types.ts                типы
src/components/                  экраны и модальные окна (React), в т.ч. NicknameModal, LeaderboardModal
src/hooks/useStageSize.ts        вписывание сцены 16:9 в любой экран
src/styles.css                   тёмная кинематографичная тема, адаптив
tools/artgen/                    пайплайн генерации сцен (SDXL + Lightning, сцены v8 — scenes_v8.py)
tools/music/gen_music.py         синтез оригинальных тем (numpy → wav → mp3 через ffmpeg)
tools/shots.mjs                  smoke-тест и скриншоты в headless Chrome (playwright-core)
tools/live_check.mjs             smoke-тест опубликованной версии (живые ассеты, API, музыка)
tools/deploy_gh.ps1              публикация резервной копии на GitHub Pages
docs/research.md                 факт-чек: посты-источники, цитаты, статусы предметов (v8)
docs/plan.md                     план и журнал работ
```

## Как сделаны сцены и звук

- Гибрид: 22 фона комнат — реалистичные современные интерьеры под факты из постов, сгенерированы локально моделью **Stable Diffusion XL base + SDXL-Lightning 8-step LoRA** (fp16, `1024×576`, 8 шагов, guidance 1.5). В v8 локации ужаты до 3–4 комнат: 8 сцен сохранились из v6/v7 (`scenes_v8.py`), 14 новых сгенерированы по промптам из `tools/artgen/scenes_v8.py` (импортирует `STYLE`/`NEG`/`SCENES` из `scenes_v6.py`/`scenes_v7.py`, реэкспортируется в `scenes.py`; прошлые итерации — `scenes_v2.py`…`scenes_v7.py`). Хаб — реальное фото рабочего места из поста 39531, апскейл до `1024×576` (`tools/artgen/hub_from_photo.py`).
- Ключевые предметы-улики — фотореалистичные пропсы: `generate_props.py` берёт векторные формы `tools/props/src/*.svg` → `tools/props/out/*.png`, перерисовывает их через SDXL img2img и вырезает фон `rembg` (u2net); белые и тонкие пропсы (торт на белой тарелке, гирлянда-леи) режутся без rembg заливкой белого фона от краёв (`cut_white_bg`, виды `whitebg`/`cutw`), а `brevno-gingerbread` доводится `make_brevno_plaque.py` (rembg isnet + розовая плашка «Я БРЕВНО»). Капли на «мокром» мониторе рисует процедурно `make_wet_glass.py` (RGBA-слой конденсата, ложится обычным alpha поверх экрана), неон — `make_neon_heart.py` (розово-белое сердце на чёрном, `screen`), плесень — `make_mold_stain.py` (`multiply`). `composite_props.py` вклеивает пропсы в сцену с мягкой тенью, масштабом, «сплющиванием» лежащих предметов, поворотом и цветокоррекцией по координатам `tools/artgen/layout.json` (36 предметов, 36 пропсов, 6 порталов, 5 пасхалок). После композита обязателен `postprocess.py`.
- Хотспоты, кропы, порталы и пасхалки выставлены вручную в `tools/artgen/layout.json`, затем `apply_layout.py` переносит их в `src/game/data.ts`, `annotate.py` рисует разметку для проверки.
- Реальные фотографии из Telegram-канала (`@welovegames`, в т.ч. посты 31014, 33784, 33811, 34268, 34279, 34283, 34361, 36968, 36970, 37056, 38549, 39531, 39537) используются в архивных блоках; единственное исключение — фото рабочего места из поста 39531, которое по просьбе автора стало сценой хаба.
- Звук: 5 старых треков вырезаны из реальных роликов канала (ffmpeg); 3 новые оригинальные темы (`title.mp3`, `stream.mp3`, `retro.mp3`) синтезированы `tools/music/gen_music.py` на numpy (без сэмплов чужих треков) и закодированы в mp3; SFX и эмбиент синтезируются в браузере через WebAudio. Иконки — inline SVG, шрифты `Unbounded` и `Manrope` собраны локально через `@fontsource`.

Перегенерировать арт (нужны Python с torch + CUDA, `diffusers`, модели в `WLG_MODELS`):

```powershell
$env:PYTHONPATH='T:\wlg_art\pylibs'; $env:WLG_MODELS='G:\wlg_art\models'
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/generate.py            # всё, чего нет
node tools/props/render_props.mjs                                              # SVG-формы -> PNG (основа для img2img)
$env:U2NET_HOME='T:\wlg_art\models\u2net'
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/generate_props.py       # реалистичные пропсы -> T:\wlg_art\props8\cut_src
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/make_brevno_plaque.py   # пряник: rembg isnet + плашка «Я БРЕВНО»
python tools/artgen/make_wet_glass.py                                           # капли на экране -> T:\wlg_art\props8\cut\wet-glass.png
python tools/artgen/make_mold_stain.py                                          # плесень -> T:\wlg_art\props8\cut\mold-stain.png
python tools/artgen/make_neon_heart.py                                          # неон-сердце -> T:\wlg_art\props8\cut\neon-heart.png
Copy-Item T:\wlg_art\props8\cut_src\*.png T:\wlg_art\props8\cut\ -Force         # не удаляет процедурные пропсы в cut
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/composite_props.py     # вклеить пропсы -> T:\wlg_art\final8
& 'T:\HelperPC-AI\venv\Scripts\python.exe' tools/artgen/postprocess.py         # PNG -> JPEG для public/assets + og.jpg
python tools/music/gen_music.py                                                # оригинальные темы (numpy + ffmpeg)
```

## Публикация

**Основная ссылка:** <https://happymilko.site/games/wlgquest/> — личный сайт автора (страница игры с `noindex, nofollow`, закрыта в `robots.txt` через `Disallow: /games/wlgquest/`, ссылок с главной и из `sitemap.xml` нет). Там же работает PHP-API таблицы лидеров.

**Резервная копия:** <https://happymilko.github.io/wlg-quest/> — GitHub Pages (остаётся работать; общая таблица лидеров там та же, через API на `happymilko.site`, при недоступности сервера — локальный зачёт).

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

`tools/deploy_gh.ps1` пушит `dist/` в ветку `gh-pages` репозитория `wlg-quest` (авторизация — Git Credential Manager) и не копирует `api/` — зеркало ходит в общий PHP на `happymilko.site`. В `C:\Projects\site\deploy.ps1` игра `games\wlgquest` добавлена в `$GameDirs`; каталоги для её ассетов создаются автоматически. PHP-файл `games/wlgquest/api/leaderboard.php` при первом запросе сам создаёт `/var/www/u3675425/data/private/wlgquest/` (права `0775`); проверка API добавлена в HTTP-проверки деплоя.

## Важно

Фанатский некоммерческий проект по мотивам канала [WELOVEGAMES](https://t.me/welovegames). Все шутки и лор — из открытых публикаций канала; никакого контента 18+, оскорблений или чужих персональных данных. Если Денис или команда канала захотят убрать или поправить какую-то формулировку/кадр — достаточно написать, поправим за минуту.
