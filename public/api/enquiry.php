<?php
// Receives the enquiry form: checks it for spam, saves it and emails the 2cqr team.
declare(strict_types=1);
require __DIR__ . '/lib.php';
const LIMITS = ['Name' => 100, 'Phone' => 30, 'Email' => 150, 'Remarks' => 3000, 'Sector' => 30, 'Page' => 200];

/** Why an enquiry looks like spam, or an empty string. Suspected spam is saved for the report but not emailed, so a real customer is never lost. */
function spamReason(array $sent, array $got): string {
    if (!empty($sent['website'])) return 'hidden box filled in';
    if (!is_int($sent['seconds'] ?? null) || $sent['seconds'] < 3) return 'sent too fast';
    if (preg_match_all('~https?://|www\.|\[url~i', $got['Name'] . ' ' . ($got['Remarks'] ?? '')) > 2) return 'many links';
    if (preg_match('~https?://|www\.~i', $got['Name'])) return 'link in the name';
    $secret = config()['turnstile_secret'] ?? '';
    if ($secret !== '') {
        if (empty($sent['human']) || !is_string($sent['human'])) return 'visitor check not passed';
        [$status, $v] = post('https://challenges.cloudflare.com/turnstile/v0/siteverify', ['secret' => $secret, 'response' => $sent['human'], 'remoteip' => visitorIp()]);
        // do not lose enquiries when the check itself is down
        if (!is_array($v) || $status >= 500 || $status === 0) error_log('2cqr site: visitor check could not be reached');
        elseif (empty($v['success'])) return 'visitor check not passed';
    }
    return '';
}
/** One email per person, so a problem with one address does not stop the others. */
function email(array $got): bool {
    $c = config(); $to = array_values(array_filter(array_map('trim', (array) ($c['enquiry_to'] ?? [])))); $from = trim($c['enquiry_from'] ?? '');
    if (!$to || $from === '') { error_log('2cqr site: enquiry email is not set up'); return false; }
    $subject = "Website enquiry: {$got['Name']}, {$got['Phone']}"; $text = '';
    foreach ($got as $k => $v) $text .= "$k: $v\n";
    $text .= "\nSent from the enquiry form on the 2cqr website.";
    $reply = filter_var($got['Email'] ?? '', FILTER_VALIDATE_EMAIL) ?: '';
    $sent = false;
    foreach ($to as $i => $address) {
        if (($c['zeptomail_token'] ?? '') !== '') {
            [$status] = post($c['zeptomail_url'] ?? 'https://api.zeptomail.in/v1.1/email', ['from' => ['address' => $from, 'name' => '2cqr website'], 'to' => [['email_address' => ['address' => $address]]], 'subject' => $subject, 'textbody' => $text] + ($reply ? ['reply_to' => [['address' => $reply]]] : []), ['Authorization: Zoho-enczapikey ' . $c['zeptomail_token']]);
            $ok = $status >= 200 && $status < 300;
        } else {
            $ok = mail($address, mb_encode_mimeheader($subject, 'UTF-8', 'B', "\r\n"), chunk_split(base64_encode($text)), ['From' => "2cqr website <$from>", 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding' => 'base64'] + ($reply ? ['Reply-To' => $reply] : []), '-f' . $from);
        }
        if ($ok) $sent = true; else error_log('2cqr site: enquiry email to recipient ' . ($i + 1) . ' failed');
    }
    return $sent;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') answer(['ok' => false], 405);
if (!fromThisSite()) answer(['ok' => false], 403);
$sent = sentJson(); $got = [];
foreach (LIMITS as $k => $max) {
    $v = is_string($sent[$k] ?? null) ? $sent[$k] : '';
    if ($k !== 'Remarks') $v = preg_replace('/[\p{Cc}\s]+/u', ' ', $v) ?? '';
    $v = mb_substr(trim($v), 0, $max);
    if ($v !== '') $got[$k] = $v;
}
if (!in_array($got['Sector'] ?? '', SECTORS, true)) $got['Sector'] = 'Not given';
$phone = $got['Phone'] ?? ''; $digits = preg_replace('/\D/', '', $phone);
if (!isset($got['Name']) || !preg_match('/^[0-9+() \-]{7,20}$/D', $phone) || strlen($digits) < 7 || strlen($digits) > 15 || preg_match('/^(\d)\1+$/', $digits)) answer(['ok' => false], 400);

$now = time(); $visitor = hash_hmac('sha256', visitorIp(), (string) (config()['db_password'] ?? '')); $ready = false;
try {
    // At most 5 enquiries a minute from one visitor
    if ((int) run('SELECT COUNT(*) FROM enquiries WHERE visitor = ? AND at > ?', [$visitor, utc($now - 60)])->fetchColumn() >= 5) answer(['ok' => false], 429);
    $ready = true;
} catch (PDOException $e) { error_log('2cqr site: database: ' . $e->getMessage()); }
$spam = spamReason($sent, $got); $saved = false;
if ($ready) try {
    run('INSERT INTO enquiries (at, name, phone, email, sector, remarks, page, spam, visitor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [utc($now), $got['Name'], $phone, $got['Email'] ?? '', $got['Sector'], $got['Remarks'] ?? '', $got['Page'] ?? '', $spam, $visitor]);
    $saved = true;
    run("UPDATE enquiries SET visitor = '' WHERE visitor <> '' AND at < ?", [utc($now - 86400)]);
} catch (PDOException $e) { error_log('2cqr site: enquiry could not be saved: ' . $e->getMessage()); }
if ($spam !== '') answer(['ok' => true]);   // a spam program learns nothing from the answer
$mailed = email($got);
answer(['ok' => $saved || $mailed], $saved || $mailed ? 200 : 502);
