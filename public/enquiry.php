<?php
declare(strict_types=1);

// Install the configuration and PHPMailer outside the web root.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function respond(int $status): void {
    http_response_code($status);
    echo json_encode(['ok' => $status === 200]);
    exit;
}
$configFile = dirname(__DIR__) . '/2cqr-enquiry/config.php';
$mailerDir = dirname(__DIR__) . '/2cqr-enquiry/PHPMailer/src';
if (!is_file($configFile) || !is_file($mailerDir . '/Exception.php') || !is_file($mailerDir . '/PHPMailer.php') || !is_file($mailerDir . '/SMTP.php')) respond(503);
$config = require $configFile;
if (!is_array($config) || empty($config['username']) || empty($config['password']) || empty($config['recipients']) || !is_array($config['recipients'])) respond(503);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 8192) respond(413);
$raw = file_get_contents('php://input', false, null, 0, 8193);
if ($raw === false || strlen($raw) > 8192) respond(413);
$data = json_decode($raw, true);
if (!is_array($data)) respond(400);
foreach (['Name', 'Phone', 'Email', 'Remarks', 'Sector', 'Page', 'website'] as $key) {
    if (isset($data[$key]) && !is_string($data[$key])) respond(400);
}
$name = trim($data['Name'] ?? '');
$phone = trim($data['Phone'] ?? '');
$email = trim($data['Email'] ?? '');
$remarks = trim($data['Remarks'] ?? '');
$sector = trim($data['Sector'] ?? '');
$page = trim($data['Page'] ?? '');
if (trim($data['website'] ?? '') !== '') respond(400);
if ($name === '' || strlen($name) > 200 || !preg_match('/^[0-9+() \-]{7,20}$/D', $phone)
    || strlen($email) > 254 || ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL))
    || strlen($remarks) > 4000 || strlen($sector) > 100 || strlen($page) > 200
    || preg_match('/[\r\n]/', $name . $email . $sector . $page)) respond(400);

// A locked shared file limits attempts across PHP workers. Never trust forwarded IP headers.
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
if (!filter_var($ip, FILTER_VALIDATE_IP)) respond(503);
$file = @fopen(dirname($configFile) . '/rate-limit.json', 'c+');
if (!$file || !flock($file, LOCK_EX)) respond(503);
$stored = stream_get_contents($file);
$state = $stored === '' ? [] : json_decode($stored, true);
if (!is_array($state)) { flock($file, LOCK_UN); fclose($file); respond(503); }
$now = time();
$state = array_filter($state, static fn($v) => is_array($v) && isset($v['start'], $v['count']) && $v['start'] > $now - 3600);
$key = hash('sha256', $ip);
if (!isset($state[$key]) && count($state) >= 5000) { flock($file, LOCK_UN); fclose($file); respond(503); }
foreach ([$key => [600, 5], 'global' => [3600, 100]] as $id => [$window, $limit]) {
    if (!isset($state[$id]) || $state[$id]['start'] <= $now - $window) $state[$id] = ['start' => $now, 'count' => 0];
    if ($state[$id]['count'] >= $limit) { flock($file, LOCK_UN); fclose($file); respond(429); }
}
$state[$key]['count']++;
$state['global']['count']++;
rewind($file);
if (!ftruncate($file, 0) || fwrite($file, json_encode($state)) === false || !fflush($file)) { flock($file, LOCK_UN); fclose($file); respond(503); }
flock($file, LOCK_UN);
fclose($file);

require_once $mailerDir . '/Exception.php';
require_once $mailerDir . '/PHPMailer.php';
require_once $mailerDir . '/SMTP.php';
try {
    $mail = new PHPMailer\PHPMailer\PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = 'smtp.gmail.com';
    $mail->Port = 587;
    $mail->SMTPSecure = PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
    $mail->SMTPAuth = true;
    $mail->Username = $config['username'];
    $mail->Password = $config['password'];
    $mail->CharSet = 'UTF-8';
    $mail->Timeout = 15;
    $mail->setFrom($config['username'], '2cqr Website');
    foreach ($config['recipients'] as $recipient) $mail->addAddress($recipient);
    if ($email !== '') $mail->addReplyTo($email, $name);
    $mail->Subject = 'New website enquiry';
    $mail->Body = "Name: $name\nPhone: $phone\nEmail: $email\nSector: $sector\nPage: $page\n\nRemarks:\n$remarks";
    $mail->send();
    respond(200);
} catch (Throwable $error) {
    error_log('Website enquiry email failed.');
    respond(503);
}
