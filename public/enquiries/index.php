<?php
// The enquiry report. The web server asks for a username and password (cPanel, Directory Privacy).
// This checks the name again, so the report stays shut if that protection is ever switched off.
declare(strict_types=1);
require dirname(__DIR__) . '/api/lib.php';
const MOST_ROWS = 5000;
header('Cache-Control: no-store, private'); header('X-Robots-Tag: noindex, nofollow');

/** Midnight in India at the start of a day (YYYY-MM-DD), some days later, as UTC. */
function indiaDay(mixed $v, int $add = 0): ?string {
    if (!is_string($v) || !preg_match('/^(\d{4})-(\d\d)-(\d\d)$/D', $v, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) return null;
    return utc(strtotime("$v 00:00:00 +05:30") + $add * 86400);
}
$who = $_SERVER['REMOTE_USER'] ?? $_SERVER['REDIRECT_REMOTE_USER'] ?? '';
if ($who === '' || !in_array($who, (array) (config()['report_users'] ?? []), true)) {
    http_response_code(403); header('Content-Type: text/plain; charset=utf-8'); exit('Please sign in to see the enquiry report.');
}
$path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH); $method = $_SERVER['REQUEST_METHOD'] ?? '';
try {
    if ($path === '/enquiries/change') {   // the team sets the sector of an enquiry, or marks it as contacted
        if ($method !== 'POST') answer(['ok' => false], 405);
        if (!fromThisSite()) answer(['ok' => false], 403);
        $sent = sentJson(); $id = $sent['id'] ?? null;
        if (!is_int($id)) answer(['ok' => false], 400);
        if (in_array($sent['sector'] ?? null, SECTORS, true)) run('UPDATE enquiries SET sector = ? WHERE id = ?', [$sent['sector'], $id]);
        elseif (($sent['contacted'] ?? null) === true) run("UPDATE enquiries SET contacted_at = ?, contacted_by = ? WHERE id = ? AND contacted_at = ''", [utc(time()), mb_substr($who, 0, 100), $id]);   // the first person to call is kept
        elseif (($sent['contacted'] ?? null) === false) run("UPDATE enquiries SET contacted_at = '', contacted_by = '' WHERE id = ?", [$id]);
        else answer(['ok' => false], 400);
        $row = run('SELECT sector, contacted_at, contacted_by FROM enquiries WHERE id = ?', [$id])->fetch();
        $row ? answer(['ok' => true, 'row' => $row]) : answer(['ok' => false], 404);
    }
    if ($method !== 'GET') answer(['ok' => false], 405);
    if ($path === '/enquiries/data') {
        $where = []; $values = [];
        if ($from = indiaDay($_GET['from'] ?? '')) { $where[] = 'at >= ?'; $values[] = $from; }
        if ($to = indiaDay($_GET['to'] ?? '', 1)) { $where[] = 'at < ?'; $values[] = $to; }
        if (in_array($_GET['sector'] ?? '', SECTORS, true)) { $where[] = 'sector = ?'; $values[] = $_GET['sector']; }
        if (($_GET['waiting'] ?? '') === '1') $where[] = "contacted_at = ''";
        if (($_GET['spam'] ?? '') !== '1') $where[] = "spam = ''";
        $rows = run('SELECT id, at, name, phone, email, sector, remarks, page, spam, contacted_at, contacted_by FROM enquiries ' . ($where ? 'WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY at DESC, id DESC LIMIT ' . (MOST_ROWS + 1), $values)->fetchAll();
        answer(['rows' => array_slice($rows, 0, MOST_ROWS), 'more' => count($rows) > MOST_ROWS]);
    }
} catch (PDOException $e) { error_log('2cqr site: report: ' . $e->getMessage()); answer(['ok' => false], 500); }
header('Content-Type: text/html; charset=utf-8'); readfile(__DIR__ . '/report.html');
