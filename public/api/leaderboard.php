<?php
declare(strict_types=1);

/**
 * Таблица лидеров «WELOVEGAMES: Квартирный вопрос» (v8).
 *
 * GET  api/leaderboard.php?limit=50 — лучшие забеги (JSON, без кеша).
 * POST api/leaderboard.php          — отправить итог забега (JSON, до 4 КБ).
 *
 * Данные лежат на хостинге сайта, вне веб-корня: <data>/private/wlgquest/leaderboard.json.
 * В таблице один лучший забег на никнейм (без учёта регистра и ё/е):
 *  - повторная отправка с тем же id не создаёт дубль;
 *  - новый результат слабее прежнего — возвращается прежний лучший (keptBetter);
 *  - новый результат лучше — заменяет прежний.
 * Сортировка: время → подсказки → промахи → дата → ник; хранится топ-500.
 *
 * Зеркало на GitHub Pages (статический хостинг) обращается к этому же API
 * кросс-доменно: для https://happymilko.github.io и локальной разработки
 * отдаются CORS-заголовки.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('Referrer-Policy: same-origin');
header('Vary: Origin');

const WLG_TOTAL_ITEMS = 36;
const WLG_STORE_LIMIT = 500;
const WLG_GET_LIMIT = 50;
const WLG_NICK_MIN = 2;
const WLG_NICK_MAX = 20;
const WLG_MAX_TIME_MS = 604800000; // 7 суток
const WLG_MAX_BODY = 4096;
const WLG_RATE_WINDOW = 600; // 10 минут
const WLG_RATE_MAX = 20; // POST-запросов с одного IP за окно

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $status, string $error): never
{
    respond($status, ['ok' => false, 'error' => $error]);
}

/** Разрешённый Origin для кросс-доменных запросов (зеркало и локальная разработка). */
function cors_origin(): ?string
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!is_string($origin) || $origin === '') {
        return null;
    }
    $mirror = preg_match('~^https://happymilko\.github\.io$~i', $origin) === 1;
    $local = preg_match('~^https?://(localhost|127\.0\.0\.1)(:\d{1,5})?$~i', $origin) === 1;
    return ($mirror || $local) ? $origin : null;
}

function data_dir(): string
{
    // Из games/wlgquest/api → <data>/private/wlgquest (вне веб-корня).
    $dir = dirname(__DIR__, 5) . '/private/wlgquest';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir;
}

function data_file(): string
{
    return data_dir() . '/leaderboard.json';
}

/** Нормализация ника: без управляющих символов и уголков, пробелы схлопнуты, ≤20 знаков. */
function clean_nickname(string $raw): string
{
    $s = preg_replace('/[\x{0000}-\x{001F}\x{007F}-\x{009F}\x{200B}-\x{200F}\x{2028}\x{2029}\x{FEFF}]/u', ' ', $raw) ?? '';
    $s = str_replace(['<', '>'], '', $s);
    $s = preg_replace('/\s+/u', ' ', $s) ?? '';
    $s = trim($s);
    if (function_exists('mb_substr')) {
        $s = mb_substr($s, 0, WLG_NICK_MAX, 'UTF-8');
    } elseif (preg_match_all('/./us', $s, $m)) {
        $s = implode('', array_slice($m[0], 0, WLG_NICK_MAX));
    }
    return trim($s);
}

function nick_length(string $s): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($s, 'UTF-8');
    }
    return (int)preg_match_all('/./us', $s);
}

/** Ключ ника для сравнения: нижний регистр, ё→е, пробелы схлопнуты. */
function nick_key(string $s): string
{
    $low = function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s);
    $low = str_replace('ё', 'е', $low);
    return preg_replace('/\s+/u', ' ', $low) ?? $low;
}

/** Простейший фильтр мата и оскорблений в никах (по подстрокам без знаков). */
function nickname_blocked(string $nickname): bool
{
    $flat = preg_replace('/[^\p{L}\p{N}]+/u', '', nick_key($nickname)) ?? '';
    if ($flat === '') {
        return false;
    }
    static $bad = [
        'хуй', 'хуя', 'хуе', 'пизд', 'бляд', 'блят', 'ебат', 'ебал', 'ебан', 'ебу', 'заеб', 'наеб', 'уеб',
        'мудак', 'мудил', 'сука', 'долбоеб', 'пидор', 'пидар', 'гандон', 'манда', 'залуп',
        'fuck', 'shit', 'bitch', 'cunt', 'asshole', 'pussy', 'cock', 'dick',
    ];
    foreach ($bad as $root) {
        if (str_contains($flat, $root)) {
            return true;
        }
    }
    return false;
}

/** Приводит запись из запроса/файла к каноническому виду или возвращает null. */
function validate_entry(mixed $raw, bool $strict = true): ?array
{
    if (!is_array($raw)) {
        return null;
    }
    $id = isset($raw['id']) && is_string($raw['id']) ? trim($raw['id']) : '';
    if (!preg_match('/^[A-Za-z0-9_-]{8,64}$/', $id)) {
        return null;
    }
    $nickname = isset($raw['nickname']) && is_string($raw['nickname']) ? clean_nickname($raw['nickname']) : '';
    $nickLen = nick_length($nickname);
    if ($nickLen < WLG_NICK_MIN || $nickLen > WLG_NICK_MAX || nickname_blocked($nickname)) {
        return null;
    }
    $timeMs = isset($raw['timeMs']) && is_numeric($raw['timeMs']) ? (int)round((float)$raw['timeMs']) : -1;
    $hints = isset($raw['hints']) && is_numeric($raw['hints']) ? (int)$raw['hints'] : -1;
    $misses = isset($raw['misses']) && is_numeric($raw['misses']) ? (int)$raw['misses'] : -1;
    $found = isset($raw['found']) && is_numeric($raw['found']) ? (int)$raw['found'] : -1;
    $total = isset($raw['total']) && is_numeric($raw['total']) ? (int)$raw['total'] : -1;
    if ($timeMs < 1000 || $timeMs > WLG_MAX_TIME_MS) {
        return null;
    }
    if ($hints < 0 || $hints > 1000 || $misses < 0 || $misses > 100000) {
        return null;
    }
    if ($strict) {
        if ($total !== WLG_TOTAL_ITEMS || $found !== WLG_TOTAL_ITEMS) {
            return null;
        }
    } elseif ($total < 1 || $total > 100 || $found < 0 || $found > $total) {
        return null;
    }
    $date = isset($raw['date']) && is_string($raw['date']) ? strtotime($raw['date']) : false;
    if ($date === false) {
        if ($strict) {
            return null;
        }
        $date = time();
    }
    // Не даём заявлять дату из будущего (часы клиента могут спешить — берём серверное время).
    if ($date > time() + 300) {
        $date = time();
    }
    return [
        'id' => $id,
        'nickname' => $nickname,
        'timeMs' => $timeMs,
        'hints' => $hints,
        'misses' => $misses,
        'found' => $found,
        'total' => $total,
        'date' => gmdate('Y-m-d\TH:i:s\Z', $date),
    ];
}

function compare_entries(array $a, array $b): int
{
    return ($a['timeMs'] <=> $b['timeMs'])
        ?: ($a['hints'] <=> $b['hints'])
        ?: ($a['misses'] <=> $b['misses'])
        ?: (strcmp((string)$a['date'], (string)$b['date']))
        ?: strcmp((string)$a['nickname'], (string)$b['nickname']);
}

/** @return array<string, array> Записи по id из файла (повреждённый JSON = пусто). */
function read_store($fh): array
{
    $out = [];
    $raw = '';
    rewind($fh);
    while (!feof($fh)) {
        $chunk = fread($fh, 65536);
        if ($chunk === false) {
            break;
        }
        $raw .= $chunk;
    }
    $data = json_decode($raw, true);
    $list = is_array($data) && isset($data['entries']) && is_array($data['entries']) ? $data['entries'] : [];
    foreach ($list as $item) {
        $clean = validate_entry($item, false);
        if ($clean !== null && !isset($out[$clean['id']])) {
            $out[$clean['id']] = $clean;
        }
    }
    return $out;
}

/** @param array<string, array> $entries Отсортированный список с одним лучшим забегом на ник. */
function best_per_nick(array $entries): array
{
    $list = array_values($entries);
    usort($list, 'compare_entries');
    $out = [];
    $seen = [];
    foreach ($list as $item) {
        $key = nick_key((string)$item['nickname']);
        if (isset($seen[$key])) {
            continue;
        }
        $seen[$key] = true;
        $out[] = $item;
    }
    return $out;
}

/** @param array<string, array> $entries @return array<int, array> Сохранённый топ (пусто — ошибка записи). */
function write_store($fh, array $entries): array
{
    $list = array_slice(best_per_nick($entries), 0, WLG_STORE_LIMIT);
    $payload = json_encode(
        ['version' => 2, 'updatedAt' => gmdate('Y-m-d\TH:i:s\Z'), 'entries' => $list],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    if ($payload === false || $list === []) {
        return [];
    }
    if (!ftruncate($fh, 0) || rewind($fh) === false) {
        return [];
    }
    $written = fwrite($fh, $payload);
    fflush($fh);
    return $written === strlen($payload) ? $list : [];
}

/** Ограничение частоты POST-запросов с одного IP (файлы вне веб-корня). */
function rate_allowed(string $ip): bool
{
    if ($ip === '') {
        return true;
    }
    $dir = data_dir() . '/rate';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        return true;
    }
    if (mt_rand(1, 50) === 1) {
        foreach (glob($dir . '/*.json') ?: [] as $old) {
            $mtime = @filemtime($old);
            if ($mtime !== false && $mtime < time() - 3600) {
                @unlink($old);
            }
        }
    }
    $fh = @fopen($dir . '/' . sha1($ip) . '.json', 'c+');
    if ($fh === false) {
        return true;
    }
    if (!flock($fh, LOCK_EX)) {
        fclose($fh);
        return true;
    }
    $raw = stream_get_contents($fh);
    $data = json_decode((string)$raw, true);
    $now = time();
    $start = is_array($data) && isset($data['start']) ? (int)$data['start'] : $now;
    $count = is_array($data) && isset($data['count']) ? (int)$data['count'] : 0;
    if ($now - $start >= WLG_RATE_WINDOW || $start > $now) {
        $start = $now;
        $count = 0;
    }
    $allowed = $count < WLG_RATE_MAX;
    if ($allowed) {
        $count++;
    }
    $payload = json_encode(['start' => $start, 'count' => $count]);
    if ($payload !== false) {
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, $payload);
        fflush($fh);
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $allowed;
}

$origin = cors_origin();
if ($origin !== null) {
    header('Access-Control-Allow-Origin: ' . $origin);
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string)$_SERVER['REQUEST_METHOD']) : 'GET';

if ($method === 'OPTIONS') {
    if ($origin === null) {
        fail(403, 'origin_not_allowed');
    }
    header('Access-Control-Allow-Methods: GET, HEAD, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept');
    header('Access-Control-Max-Age: 86400');
    http_response_code(204);
    exit;
}

if ($method !== 'GET' && $method !== 'HEAD' && $method !== 'POST') {
    header('Allow: GET, HEAD, POST, OPTIONS');
    fail(405, 'method_not_allowed');
}

$file = data_file();

if ($method === 'GET' || $method === 'HEAD') {
    $limit = WLG_GET_LIMIT;
    if (isset($_GET['limit']) && is_numeric($_GET['limit'])) {
        $limit = max(1, min(WLG_GET_LIMIT, (int)$_GET['limit']));
    }
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        fail(503, 'storage_unavailable');
    }
    flock($fh, LOCK_SH);
    $entries = read_store($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    $list = best_per_nick($entries);
    respond(200, [
        'ok' => true,
        'total' => count($list),
        'updatedAt' => gmdate('Y-m-d\TH:i:s\Z'),
        'entries' => array_slice($list, 0, $limit),
    ]);
}

// POST: отправка результата забега
$ip = isset($_SERVER['REMOTE_ADDR']) && is_string($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';
if (!rate_allowed($ip)) {
    header('Retry-After: ' . WLG_RATE_WINDOW);
    fail(429, 'rate_limited');
}

$length = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
if ($length > WLG_MAX_BODY) {
    fail(413, 'payload_too_large');
}
$body = file_get_contents('php://input', false, null, 0, WLG_MAX_BODY + 1);
if ($body === false || strlen($body) > WLG_MAX_BODY) {
    fail(413, 'payload_too_large');
}
$input = json_decode($body, true);
if (!is_array($input)) {
    fail(400, 'invalid_json');
}
$entry = validate_entry($input, true);
if ($entry === null) {
    fail(422, 'invalid_entry');
}

$fh = @fopen($file, 'c+');
if ($fh === false) {
    fail(503, 'storage_unavailable');
}
if (!flock($fh, LOCK_EX)) {
    fclose($fh);
    fail(503, 'storage_busy');
}
$entries = read_store($fh);

if (isset($entries[$entry['id']])) {
    $existing = $entries[$entry['id']];
    flock($fh, LOCK_UN);
    fclose($fh);
    respond(200, [
        'ok' => true,
        'saved' => true,
        'duplicate' => true,
        'keptBetter' => false,
        'entry' => $existing,
    ]);
}

$key = nick_key($entry['nickname']);
$existingSameNick = null;
foreach ($entries as $item) {
    if (nick_key((string)$item['nickname']) !== $key) {
        continue;
    }
    if ($existingSameNick === null || compare_entries($item, $existingSameNick) < 0) {
        $existingSameNick = $item;
    }
}
if ($existingSameNick !== null && compare_entries($entry, $existingSameNick) >= 0) {
    flock($fh, LOCK_UN);
    fclose($fh);
    respond(200, [
        'ok' => true,
        'saved' => false,
        'duplicate' => false,
        'keptBetter' => true,
        'entry' => $existingSameNick,
    ]);
}

foreach ($entries as $id => $item) {
    if (nick_key((string)$item['nickname']) === $key) {
        unset($entries[$id]);
    }
}
$entries[$entry['id']] = $entry;
$stored = write_store($fh, $entries);
if ($stored === []) {
    flock($fh, LOCK_UN);
    fclose($fh);
    fail(500, 'storage_write_failed');
}
flock($fh, LOCK_UN);
fclose($fh);

$inTop = false;
$canonical = null;
foreach ($stored as $item) {
    if ($item['id'] === $entry['id']) {
        $inTop = true;
        break;
    }
}
if (!$inTop) {
    foreach ($stored as $item) {
        if (nick_key((string)$item['nickname']) === $key) {
            $canonical = $item;
            break;
        }
    }
    respond(200, [
        'ok' => true,
        'saved' => false,
        'duplicate' => false,
        'keptBetter' => $canonical !== null,
        'entry' => $canonical ?? $entry,
    ]);
}

respond(200, [
    'ok' => true,
    'saved' => true,
    'duplicate' => false,
    'keptBetter' => false,
    'entry' => $entry,
]);
