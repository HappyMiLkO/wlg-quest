<?php
declare(strict_types=1);

/**
 * Таблица лидеров «WELOVEGAMES: Квартирный вопрос» (v7).
 *
 * GET  api/leaderboard.php?limit=50 — лучшие забеги (JSON, без кеша).
 * POST api/leaderboard.php          — отправить итог забега (JSON, до 4 КБ).
 *
 * Данные лежат вне веб-корня: <data>/private/wlgquest/leaderboard.json.
 * Повторная отправка с тем же id не создаёт дубль. Записи валидируются,
 * сортируются по времени → подсказкам → промахам → дате → нику; хранится топ-500.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('Referrer-Policy: same-origin');

const WLG_TOTAL_ITEMS = 36;
const WLG_STORE_LIMIT = 500;
const WLG_GET_LIMIT = 50;
const WLG_NICK_MIN = 2;
const WLG_NICK_MAX = 20;
const WLG_MAX_TIME_MS = 604800000; // 7 суток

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

function data_file(): string
{
    // Из games/wlgquest/api → <data>/private/wlgquest (вне веб-корня).
    $dir = dirname(__DIR__, 5) . '/private/wlgquest';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir . '/leaderboard.json';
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
    if ($nickLen < WLG_NICK_MIN || $nickLen > WLG_NICK_MAX) {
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

/** @param array<string, array> $entries */
function write_store($fh, array $entries): bool
{
    $list = array_values($entries);
    usort($list, 'compare_entries');
    $list = array_slice($list, 0, WLG_STORE_LIMIT);
    $payload = json_encode(
        ['version' => 1, 'updatedAt' => gmdate('Y-m-d\TH:i:s\Z'), 'entries' => $list],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    if ($payload === false) {
        return false;
    }
    if (!ftruncate($fh, 0) || rewind($fh) === false) {
        return false;
    }
    $written = fwrite($fh, $payload);
    fflush($fh);
    return $written === strlen($payload);
}

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string)$_SERVER['REQUEST_METHOD']) : 'GET';
if ($method !== 'GET' && $method !== 'HEAD' && $method !== 'POST') {
    header('Allow: GET, HEAD, POST');
    fail(405, 'method_not_allowed');
}

$file = data_file();
$fh = @fopen($file, 'c+');
if ($fh === false) {
    fail(503, 'storage_unavailable');
}

if ($method === 'GET' || $method === 'HEAD') {
    $limit = WLG_GET_LIMIT;
    if (isset($_GET['limit']) && is_numeric($_GET['limit'])) {
        $limit = max(1, min(WLG_GET_LIMIT, (int)$_GET['limit']));
    }
    flock($fh, LOCK_SH);
    $entries = read_store($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    $list = array_values($entries);
    usort($list, 'compare_entries');
    respond(200, [
        'ok' => true,
        'total' => count($list),
        'entries' => array_slice($list, 0, $limit),
    ]);
}

// POST: отправка результата забега
$length = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
if ($length > 4096) {
    fclose($fh);
    fail(413, 'payload_too_large');
}
$body = file_get_contents('php://input', false, null, 0, 4097);
if ($body === false || strlen($body) > 4096) {
    fclose($fh);
    fail(413, 'payload_too_large');
}
$input = json_decode($body, true);
if (!is_array($input)) {
    fclose($fh);
    fail(400, 'invalid_json');
}
$entry = validate_entry($input, true);
if ($entry === null) {
    fclose($fh);
    fail(422, 'invalid_entry');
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
    respond(200, ['ok' => true, 'saved' => false, 'duplicate' => true, 'entry' => $existing]);
}
$entries[$entry['id']] = $entry;
$all = array_values($entries);
usort($all, 'compare_entries');
$inTop = false;
foreach (array_slice($all, 0, WLG_STORE_LIMIT) as $item) {
    if ($item['id'] === $entry['id']) {
        $inTop = true;
        break;
    }
}
if (!write_store($fh, $entries)) {
    flock($fh, LOCK_UN);
    fclose($fh);
    fail(500, 'storage_write_failed');
}
flock($fh, LOCK_UN);
fclose($fh);

respond(200, ['ok' => true, 'saved' => $inTop, 'entry' => $entry]);
