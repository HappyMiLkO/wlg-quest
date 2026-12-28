# План работ: WELOVEGAMES: Квартирный вопрос

## Сделано (раунд v6 — «ближе к фактам»)

- [x] Факт-чек по открытым источникам (Telegram @welovegames, Twitch-клипы/описание) — `docs/research.md`.
- [x] Пересобран состав 24 предметов: только подтверждённые факты/фото; убраны пепельница, спасательный круг, чемодан,
      кнопка квиза, кассета «Сибирь», посылка, открытка, кот и др.
- [x] Воспоминания: поле `memory` у локации и комнаты, карточка при входе в локацию, строка под сценой, карточки в интро.
- [x] Тексты интро, финала, помощи, архивных подписей, пасхалок и миссов переписаны по фактам.
- [x] Сцены v6 (21 шт., SDXL + Lightning, реалистичные современные интерьеры) — `T:\wlg_art\out6`; хаб v6 (рабочий стол у
      окна, seed 6566) в v7 заменён реальным фото из поста 39531.
- [x] Пропсы v6 отрендерены; `layout.json` (порталы/5 пасхалок/24 предмета/23 пропса), `composite_props.py`,
      `annotate.py`, `apply_layout.py`, `tsc`, тесты (17/17), сборка, `postprocess.py`, `tools/shots.mjs` — без ошибок.
- [x] `README.md` и `docs/research.md` обновлены под финальное состояние (включая музыку и публикацию).

## Перенос на личный сайт (сделано)

- [x] Адрес: `https://happymilko.site/games/wlgquest/`; старый GitHub Pages `https://happymilko.github.io/wlg-quest/`
      не отключён и обновлён той же сборкой (резерв).
- [x] `C:\Projects\site\games\wlgquest\` — сборка игры; в `C:\Projects\site\deploy.ps1` добавлены `games\wlgquest`
      в `$GameDirs`, автосоздание каталогов и HTTP-проверки страницы, хаба и музыки.
- [x] На странице игры `<meta name="robots" content="noindex, nofollow">`; в `C:\Projects\site\robots.txt` —
      `Disallow: /games/wlgquest/`.
- [x] Ссылок на игру нет ни на главной, ни в `sitemap.xml`, `noindex` в исходнике страницы.
- [x] `deploy.ps1 -Plan` и боевой деплой прошли: бэкап, SCP, сверка SHA-256, HTTP 200.
- [x] Итоговая ссылка для конкурсной заявки — на `happymilko.site/games/wlgquest/`.

## Фоновая музыка локаций (v6.1, сделано)

- [x] Найдены посты @welovegames про нейро-музыку: 26841 (Suno-стрим, `youtu.be/nJ2S53k9asM`), 30529, 30600
      («Лучшие моменты за июнь», `youtu.be/U_CsfQkuCcA`), 38017 («Дерзкие пиратские песни от нейросети»,
      `youtube.com/shorts/SAoNUnr3gX0`), 21314. Аудиофайлов в Telegram нет — треки вырезаны из роликов (ffmpeg).
- [x] 5 треков в `public/assets/music/` (`hub`, `aqua`, `awards`, `meetup`, `birthday`), зациклены, с плавными
      переходами и общим mute; старт после первого действия пользователя (autoplay-политики браузеров).
- [x] Источники и тайм-коды указаны в README, `docs/research.md`, HelpModal и в `credit` каждого трека в `data.ts`.

## Раунд v7: две новые локации, никнейм, лидерборд, звук (сделано)

### Факты и новые зоны

- [x] Собраны факты по новогодней стримхате «В гостях у деда» (10–14 декабря 2025, посты 33530–33927, фото 33811).
- [x] Собраны факты по ретро-министримхате «Вперёд в прошлое» (2–11 января 2026, посты 34268–34373): имя «Кошка»
      и состав «Денис + Ира Tabula + Кошка» подтверждены постами 34268/34273/34279/34283; афиши 34268/34279/34283/34361.
- [x] Добавлены зоны `stream` (5 комнат: hall/living/kitchen/bath/desk; 6 предметов) и `retro`
      (5 комнат: living/pc/kitchen/night/shelf; 6 предметов). Итого 6 локаций, 30 комнат, 36 предметов.
- [x] 8 архивных фото в `public/assets/archive/` (`stream-1..4.jpg`, `retro-1..4.jpg`).
- [x] `src/game/data.ts`: зоны, лор, воспоминания, архив, 8 музыкальных тем (`TITLE_MUSIC`), `HUB_EGGS`
      (кружка с сердцем, геймпад, клавиатура, блокнот, смартфон), `MISS_LINES` (10 строк), `INTRO_SLIDES`
      (6 зон / 36 предметов).

### Арт v7

- [x] 12 новых SVG-пропсов (`tools/props/src/` + PNG в `out/`), `layout.json` обновлён: 36 предметов, 35 пропсов,
      6 порталов, 5 пасхалок (портал `retro` добавлен).
- [x] `tools/artgen/scenes_v7.py` (10 сцен) импортирует `STYLE`/`NEG`/`SCENES` из `scenes_v6`, `scenes.py` реэкспортирует
      v7; сцены сгенерированы (SDXL + Lightning, `T:\wlg_art\out7`), скомпозированы (`T:\wlg_art\final`), прошли
      `postprocess.py`.
- [x] Хаб v7 — реальное фото рабочего места WLG Universe из поста 39531 (18.12.2026): `tools/artgen/hub_from_photo.py`
      апскейлит его до `1024×576` → `T:\wlg_art\final\hub.png` → `hub.jpg`/`og.jpg`; 6 порталов на мониторы и полку,
      5 пасхалок на кружку с сердцем, геймпад, клавиатуру, блокнот и смартфон.
- [x] Арт-правки перед деплоем (по просьбе автора): гавайская рубашка перерисована в духе Vice City (бирюза, пальмы,
      фламинго); стопка «ДОДО» опущена на стол (низ коробок на плоскости стола, тень у основания); рисунок зрительницы
      перенесён из стрим-уголка в гостиную и стоит на коричневом диване; неоновое сердце переехало на кирпичную стену
      стрим-уголка (в каждой комнате остался хотя бы один предмет); обновлены hotspot/crop, подсказки и `logic.test.ts`.

### Код v7

- [x] Никнейм: `NicknameModal`, `normalizeNickname`/`isValidNickname` (2–20 символов), обязательное окно при входе,
      смена ника на титуле, хранение `nickname`/`submittedAt` в `wlg-quest-v1`.
- [x] Таблица лидеров: `src/game/leaderboard.ts` (GET top-50 + POST, timeout 5 с, fallback в localStorage
      `wlg-quest-leaderboard-v1`), `LeaderboardModal` (место, время, подсказки, промахи, дата, подсветка себя),
      кнопки на титуле/в шапке/на финале, автоотправка после финала, `buildLeaderboardEntry`/`sanitizeEntry`/
      `sortLeaderboard`/`mergeLeaderboard`.
- [x] PHP API: `public/api/leaderboard.php` — JSON в `dirname(__DIR__, 5) . '/private/wlgquest/leaderboard.json'`
      (вне веб-корня), `no-store`, валидация, дедупликация по `id`, топ-500 на диске / топ-50 в ответе, `php -l` — OK.
- [x] Звук: 13 SFX и 7 эмбиент-подложек (`sfx.ts`: `click/open/found/miss/complete/finale/tab/hint/egg/nickname/
      submit/zone/error`; `hum/water/hall/waves/crackle/fire/tape`), `ambienceFor` для хаба и комнат; 3 оригинальные
      темы (`title.mp3`, `stream.mp3`, `retro.mp3`) синтезированы `tools/music/gen_music.py` (numpy → mp3), подключены
      `TITLE_MUSIC`/`stream`/`retro`; `hub` остаётся клип-треком.
- [x] UI/тексты: `TitleScreen`, `IntroSlides`, `HubView`, `FinaleView`, `ZoneView`, `ZoneCompleteModal`, `HelpModal`,
      `ArchiveModal`, `ArtifactIcon` (иконки `stream`/`retro`), `Icons` (`TrophyIcon`), `styles.css` (ник-модалка,
      лидерборд, 6 карточек/слотов, адаптив).
- [x] Счётчики 4/20/24 заменены на 6/30/36 в `index.html` (meta/OG), README, `docs/research.md`, `docs/plan.md`,
      тестах и компонентах.
- [x] `tools/shots.mjs` и `tools/live_check.mjs` обновлены под обязательный ввод ника, лидерборд, новые зоны и mp3.
- [x] `tools/artgen/apply_layout.py` (проверено: координаты в `data.ts` совпадают с `layout.json`).

### Проверка и деплой v7

- [x] `npx tsc -b`, `npm test -- --run` (24 теста), `npx vite build`, `node tools/shots.mjs` — без ошибок консоли.
- [x] Скриншоты ПК/телефон/ландшафт: ник-модалка, хаб с 6 порталами, `stream` и `retro`, лидерборд, финал;
      отдельно проверены новые кадры арт-правок (фото-хаб, рубашка, «ДОДО» на столе, рисунок на коричневом диване,
      неоновое сердце на кирпичной стене).
- [x] `C:\Projects\site\deploy.ps1`: добавлены проверки `games/wlgquest/api/leaderboard.php` и новых mp3; деплой,
      проверка живого API (GET 200, POST 200 `saved`, повтор POST `duplicate`, невалидный POST 422; тестовая запись
      удалена) и `node tools/live_check.mjs` на основном сайте и резервном GitHub Pages — оба без проблем.
- [x] GitHub Pages обновлён (`deploy_gh.ps1 -SkipBuild`), git commit/push v7 в `main`.

## Раунд v8: 22 фотореалистичные комнаты и правки арта (сделано)

- [x] Локации ужаты до 3–4 комнат (4/4/4/3/4/3, всего 22): `aqua` — hall/bath/room/kitchen; `awards` —
      stage/makeup/foyer/vault; `meetup` — entrance/hall/playzone/lounge; `birthday` — living/kitchen/nostalgia;
      `stream` — hall/kitchen/bath/desk; `retro` — living/pc/shelf. Все 36 предметов сохранены (по 6 на локацию).
- [x] `tools/artgen/scenes_v8.py`: 22 сцены + хаб (4 сцены регенерированы, 14 новых, 4 приняты; `T:\wlg_art\out8`),
      `scenes.py` реэкспортирует v8; `data.ts` и `layout.json` пересобраны под 22 комнаты.
- [x] 36 фотореалистичных пропсов: 33 через `generate_props.py` (`cut`/`cutw`/`photo`/`whitebg`, заливка белого фона
      `cut_white_bg` для торта и леи) + 3 процедурных (`make_wet_glass.py` — RGBA-конденсат обычным alpha,
      `make_mold_stain.py` — `multiply`, `make_neon_heart.py` — `screen`); `make_brevno_plaque.py` — rembg isnet
      и розовая плашка «Я БРЕВНО».
- [x] Исправлены неточности по аудиту: `flower-lei` (новый `cutw`), `heart-cake` (t2i `whitebg`, белый торт с
      красным сердцем и свечой), `brevno-gingerbread` (t2i + плашка), `neon-heart` (сердце с ореолом вместо
      квадратной рамки), `wet-monitor` (капли читаются, не `screen`), `meetup-cable` (прозрачность внутри петли),
      `dodo-stack` опущена на стойку бара, `hawaiian-shirt` сложена на диван, `sega-cartridge` лежит плашмя на
      журнальном столике; в `aqua/bath` одна ванна.
- [x] Тексты `data.ts` сверены со сценами: «на раковине — банка», «среди статуэток — микрофон и ключ»,
      «на консольном столике», рубашка на диване и провод на коробке, «белый торт с красным сердцем и одна свеча»,
      шапка на бачке, кексик без «розовый»; исправлены hotspot/crop `ps-controller` (в пределах 100%).
- [x] `layout.json` + `apply_layout.py`; `composite_props.py` → `T:\wlg_art\final8`; `annotate.py --sheet`;
      `make_item_sheets.py` — просмотрены все 22 сцены и 36 кропов; `postprocess.py` → 22 JPEG в
      `public/assets/zones/...` и `og.jpg`; 10 неиспользуемых старых сцен удалены.
- [x] `npx tsc -b`, `npm test -- --run` (24/24), `npx vite build`, `node tools/shots.mjs` (43 скрина, без ошибок
      консоли; проверены 32–43 и общие экраны).
- [x] `README.md`, `docs/research.md` и `docs/plan.md` обновлены под v8 (22 комнаты, процедурные скрипты,
      `cut_white_bg`, `make_brevno_plaque.py`).
- [x] Деплой: `C:\Projects\site\deploy.ps1` (`happymilko.site/games/wlgquest/`) и `tools/deploy_gh.ps1` (GitHub
      Pages); `node tools/live_check.mjs` на обоих адресах — без проблем.

## Раунд v8.1: доработка онлайн-таблицы лидеров (сделано)

- [x] PHP API `public/api/leaderboard.php`: CORS для зеркала `https://happymilko.github.io` и локальной разработки
      (+OPTIONS preflight), один лучший забег на ник (без учёта регистра и ё/е), `keptBetter` при более слабой
      переигровке, `version: 2` файла, лимит POST 20 запросов / 10 минут с IP (`private/wlgquest/rate/`), фильтр
      ников от мата/оскорблений, `php -l` — OK.
- [x] Клиент `src/game/leaderboard.ts`: `resolveApiUrl` — на основном сайте/локально относительный `api/leaderboard.php`,
      на зеркалах абсолютный `https://happymilko.site/games/wlgquest/api/leaderboard.php`; офлайн-результаты
      сохраняются с `local: true` и досылаются `syncLocalEntries()` при открытии таблицы; `keptBetter` и
      канонический лучший результат; `total` участников.
- [x] `LeaderboardModal`: итог «твой лучший результат», метки «ты» и «локально», топ-3, счётчик участников,
      сообщение об отправленных отложенных результатах, обновлённые тексты; `NicknameModal`/`logic.ts` —
      тот же фильтр ников и подсказка; `FinaleView`/`App` — статус `kept` («в таблице уже есть результат получше»).
- [x] `tools/deploy_gh.ps1` больше не публикует `api/leaderboard.php` в `gh-pages` (раньше исходник PHP отдавался
      как статика); `tools/live_check.mjs` ждёт общий зачёт на обоих адресах, проверяет API и отсутствие утечки PHP;
      `tools/shots.mjs` — заглушка API повторяет контракт v2.
- [x] Тесты: `npx tsc -b`, `npm test -- --run` (29/29: адрес API, фильтр ников, офлайн-очередь, `keptBetter`, `total`),
      `npx vite build`, `node tools/shots.mjs` (43 скрина, без ошибок; проверены скрины таблицы на ПК/телефоне).
- [x] Деплой на `happymilko.site` и GitHub Pages, живая проверка API (CORS с зеркала, лучший результат на ник,
      дубликат id, невалидный POST 422, лимит/фильтр), тестовая запись удалена, `live_check.mjs` на обоих URL —
      без проблем; README и план обновлены.

## Раунд v8.2: проверка и правка расположения предметов (сделано)

- [x] Локальный визуальный редактор `npm run edit:items` (`editor.html`, `src/editor/`, `tools/item_editor.mjs`):
      все 6 локаций и 22 комнаты, сетка 10%, жёлтые рамки hotspot и голубые crop, перетаскивание и ресайз мышью
      (шаг 0.5%, `Alt` — свободно), числовой ввод, стрелки/`Shift`, `Ctrl+S`, отмена правок, сброс предмета,
      предпросмотр карточки, копирование таблицы координат, ссылка на игру.
- [x] Сохранение пишет в `tools/artgen/layout.json` и `src/game/data.ts` (та же схема, что у `apply_layout.py`),
      Vite HMR перезагружает игру — изменения видны сразу после сохранения и после обновления страницы во всех комнатах.
      Редактор и его API живут только в dev-скрипте, `editor.html` не попадает в `dist/` и на прод.
- [x] `docs/item-positions.md` — таблица координат всех 36 предметов (hotspot и crop), README обновлён.
- [x] Проверка: `npx tsc -b`, `npm test -- --run` (29/29), `npx vite build` (в `dist/` нет `editor.html` и редактора),
      e2e в headless Chrome: перетаскивание/ресайз/числовой ввод/сохранение/перезагрузка/откат, HMR игры.

## Раунд v8.3: слои предметов, перемещение и замена рисунка (сделано)

- [x] `tools/artgen/build_item_layers.py`: чистые фоны 22 комнат из `T:\wlg_art\out8` → `public/assets/zones/...jpg` (JPEG q86); 36 слоёв предметов из `props8/cut` с обработкой `composite_props.py` (цветокор, поворот, squash, opacity, soft, тень, blend) и обрезкой прозрачных краёв → `public/assets/items/<id>.webp` (WebP q90). `mold-stain` — `multiply`, `neon-heart` — `screen`, остальные — `normal`; сверка с эталонными композитами `final8` — MAE 1.2–2.4/255 (на уровне JPEG-фона).
- [x] `layout.json` расширен полями `art`, `artSrc`, `artBlend` у каждого предмета и блоком `itemDefaults` (`art`, `artBlend`) для кнопки «Исходный рисунок»; `apply_layout.py` синхронно переносит их в `src/game/data.ts`, `--check` совместим.
- [x] `types.ts`, `data.ts`, `logic.test.ts`: тип `ArtBlend`, поля `ItemDef.art/artSrc/artBlend`, проверки в тестах (29/29).
- [x] Рендер: `Scene`/`ZoneView` рисуют предметы комнаты отдельными слоями (`SceneLayers`, `mix-blend-mode`, под hotspot-кнопками); `SceneCrop` собирает карточку находки из фона и всех слоёв комнаты; `ItemCard` и превью редактора используют его же.
- [x] Редактор `npm run edit:items`: режим «Предмет» по умолчанию (фиолетовая рамка `art`: перетаскивание, ресайз, числовой ввод), «Зона клика», «Кадр карточки»; загрузка PNG/WebP/JPG (`POST /__editor/art` → `public/assets/items/custom/<id>-<timestamp>.<ext>`, проверка сигнатуры, лимит 8 МБ), вписывание в рамку с сохранением пропорций, выбор наложения, «Исходный рисунок», «Hotspot по предмету», «Кадр по предмету», миниатюра карточки.
- [x] Сервер редактора: валидация `artSrc`/`artBlend` при сохранении, очистка неиспользуемых файлов `custom/`, watcher игнорирует `custom/` (нет полной перезагрузки), dev-отдача `custom/` собственным middleware (Vite не видит файлы, добавленные в `public/` после старта); в production-сборке нет `editor.html`/`__editor`, `assets/items` копируются в `dist`.
- [x] Документация: `docs/item-positions.md` (колонка `art`), README (слои, замена рисунка, пайплайн), план.
- [x] Проверка: `npx tsc -b`, `npm test -- --run` (29/29), `npx vite build`, `apply_layout.py --check`; e2e в headless Chrome (drag/resize/числа, загрузка PNG/WebP/JPG, blend, сохранение в layout.json/data.ts, HMR, игра и карточка с custom-слоем, reload, «Исходный рисунок», очистка `custom/`, восстановление исходных файлов), скриншоты редактора/игры/карточки.

## Раунд v8.4: авто-удаление фона у загружаемых картинок (сделано)

- [x] `src/editor/cutBackground.ts`: при загрузке картинки в редакторе определяется фон по цветам рамки (однотонный — любой цвет; «шахматка»/два-три нейтральных цвета, как у PNG «без фона», сохранённых в JPG). Фон вырезается заливкой от края + удалением замкнутых просветов внутри предмета; мелкий шум и ореолы по краю подчищаются (проекционное матирование по цвету ядра предмета), прозрачные поля обрезаются, результат отдаётся PNG с альфа-каналом (при >8 МБ — WebP). Картинки с настоящей альфой не трогаются, сложный фон (фото/градиент) загружается как есть.
- [x] Редактор: флажок «Убирать фон» (включён по умолчанию) в панели предмета; сообщение после загрузки поясняет результат («фон-шахматка убран», «однотонный фон убран», «прозрачность сохранена», «фон не распознан — загружено как есть»); вписывание новой картинки в рамку сохраняет центр и площадь рамки, чтобы повторные замены с разными пропорциями не сжимали предмет.
- [x] Тесты: `src/editor/cutBackground.test.ts` (6 тестов: белый/цветной фон, шахматка, замкнутый просвет, градиент, пёстрый фон); всего 35/35.
- [x] Проверка: `npx tsc -b`, `npm test -- --run` (35/35), e2e в headless Chrome (шахматка-JPG, белый и зелёный фон, настоящая альфа WebP, градиент, выключенный флажок; сохранение и очистка `custom/`; слой в игре, карточка находки и превью редактора; reload, возврат исходного рисунка), `npx vite build`, `apply_layout.py --check`.
- [x] Документация: README (авто-вырезание фона, флажок, пайплайн), план.

## Открытые вопросы (не блокеры)

- [ ] Логотип WLG и разрешение на использование ника/фото — по договорённости с каналом.
- [x] Базовый фильтр ников от мата/оскорблений — в PHP API и клиентской проверке; список при необходимости расширяется.
