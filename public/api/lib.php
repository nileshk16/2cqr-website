<?php
// Shared by the enquiry form and the enquiry report. It prints nothing by itself.
declare(strict_types=1);
ini_set('display_errors', '0');
const SECTORS = ['Library', 'Jewellery', 'Retail', 'Garments', 'Logistics', 'Manufacturing', 'Campus', 'Not given'];

/** The settings live in private/config.php beside the website folder, so no visitor can open them and no update replaces them. */
function config(): array {
    static $c = null;
    if ($c === null) {
        $f = getenv('SITE_CONFIG') ?: dirname(__DIR__, 2) . '/private/config.php';
        $c = is_file($f) ? require $f : [];
        if (!is_array($c) || !$c) { error_log("2cqr site: settings not found at $f"); $c = []; }
    }
    return $c;
}
function answer(array $body, int $status = 200): never {
    http_response_code($status); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store, private');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); exit;
}
function db(): PDO {
    static $db = null;
    if ($db) return $db;
    $c = config();
    $db = new PDO('mysql:host=' . ($c['db_host'] ?? 'localhost') . ';dbname=' . ($c['db_name'] ?? '') . ';charset=utf8mb4', $c['db_user'] ?? '', $c['db_password'] ?? '',
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false, PDO::ATTR_TIMEOUT => 5]);
    $db->exec("CREATE TABLE IF NOT EXISTS enquiries (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        at CHAR(24) NOT NULL,                             -- time received, UTC
        name VARCHAR(100) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        email VARCHAR(150) NOT NULL DEFAULT '',
        sector VARCHAR(30) NOT NULL DEFAULT 'Not given',  -- from the page it was sent from; the team can change it in the report
        remarks TEXT NOT NULL,
        page VARCHAR(200) NOT NULL DEFAULT '',
        spam VARCHAR(60) NOT NULL DEFAULT '',             -- empty, or why it looked like spam
        contacted_at CHAR(24) NOT NULL DEFAULT '',        -- empty until someone marks it as contacted
        contacted_by VARCHAR(100) NOT NULL DEFAULT '',
        visitor CHAR(64) NOT NULL DEFAULT '',             -- scrambled network address, only for the limit per minute; cleared after a day
        KEY at (at), KEY visitor (visitor, at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    return $db;
}
function run(string $sql, array $values = []): PDOStatement { $s = db()->prepare($sql); $s->execute($values); return $s; }
/** A moment as UTC text, such as 2026-12-28T05:20:32.000Z. */
function utc(int $t): string { return gmdate('Y-m-d\TH:i:s', $t) . '.000Z'; }
/** Browsers name the page that sends a request. Requests from any other website are refused. */
function fromThisSite(): bool {
    $o = parse_url($_SERVER['HTTP_ORIGIN'] ?? ''); $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
    return is_array($o) && isset($o['host']) && $host !== '' && strtolower($o['host']) . (isset($o['port']) ? ':' . $o['port'] : '') === $host;
}
function sentJson(): array {
    $raw = (string) file_get_contents('php://input', false, null, 0, 16001);
    if (strlen($raw) > 16000) answer(['ok' => false], 413);
    $d = json_decode($raw, true);
    if (!is_array($d)) answer(['ok' => false], 400);
    return $d;
}
function inRange(string $ip, string $range): bool {
    [$net, $bits] = explode('/', $range); $a = @inet_pton($ip); $b = inet_pton($net); $bits = (int) $bits;
    if ($a === false || strlen($a) !== strlen($b)) return false;
    $n = intdiv($bits, 8); $left = $bits % 8;
    return substr($a, 0, $n) === substr($b, 0, $n) && (!$left || (ord($a[$n]) >> (8 - $left)) === (ord($b[$n]) >> (8 - $left)));
}
/** The visitor's address. 2cqr.in goes through Cloudflare, which passes the real address on; that note is believed only when Cloudflare itself sent it. Ranges: cloudflare.com/ips */
function visitorIp(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? ''; $real = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
    if ($real === '' || !filter_var($real, FILTER_VALIDATE_IP)) return $ip;
    foreach (['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22', '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'] as $r) if (inRange($ip, $r)) return $real;
    return $ip;
}
/** Sends JSON to a web service and returns [status, answer]. Status 0 means it could not be reached. */
function post(string $url, array $body, array $headers = []): array {
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($body, JSON_INVALID_UTF8_SUBSTITUTE), CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json', ...$headers], CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4]);
    $r = curl_exec($c); $status = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    return [$r === false ? 0 : $status, json_decode((string) $r, true)];
}
