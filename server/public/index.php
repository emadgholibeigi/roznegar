<?php
declare(strict_types=1);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);
require_once dirname(__DIR__) . '/src/Database.php';
require_once dirname(__DIR__) . '/src/Api.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
$requestId = bin2hex(random_bytes(8));
header('X-Request-Id: ' . $requestId);
try {
    $config = roznegarConfig();
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    $allowed = in_array($origin, $config['allowed_origins'], true);
    if ($origin !== '' && !$allowed) throw new ApiFault(403, 'مبدأ درخواست مجاز نیست.');
    if ($allowed && $origin !== '') {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        header('Access-Control-Expose-Headers: Retry-After, X-Request-Id');
        header('Access-Control-Max-Age: 600');
        header('Vary: Origin');
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'OPTIONS') { http_response_code($allowed ? 204 : 403); exit; }
    if (!in_array($method, ['GET','POST'], true)) { header('Allow: GET, POST, OPTIONS'); throw new ApiFault(405, 'روش درخواست مجاز نیست.'); }
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 1048576) throw new ApiFault(413, 'حجم درخواست بیش از حد مجاز است.');
    $raw = file_get_contents('php://input', false, null, 0, 1048577);
    if ($raw === false || strlen($raw) > 1048576) throw new ApiFault(413, 'حجم درخواست بیش از حد مجاز است.');
    if ($method === 'POST' && !str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) throw new ApiFault(415, 'درخواست باید JSON باشد.');
    try { $input = $raw === '' ? [] : json_decode($raw, true, 64, JSON_THROW_ON_ERROR); }
    catch (JsonException) { throw new ApiFault(400, 'ساختار JSON معتبر نیست.'); }
    if (!is_array($input) || ($input !== [] && array_is_list($input))) throw new ApiFault(400, 'درخواست باید یک شیء JSON باشد.');
    $pdo = roznegarDatabase($config);
    $api = new RoznegarApi($pdo, $config);
    $authorization = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    $result = $api->handle($method, trim((string)($_GET['route'] ?? ''), '/'), $input, $authorization, (string)($_SERVER['REMOTE_ADDR'] ?? ''), $_GET);
    echo json_encode($result, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (ApiFault $error) {
    http_response_code($error->status);
    if ($error->retryAfter) header('Retry-After: ' . $error->retryAfter);
    echo json_encode(['message' => $error->getMessage(), 'requestId' => $requestId], JSON_UNESCAPED_UNICODE);
} catch (Throwable $error) {
    $busy = $error instanceof PDOException && in_array((int)($error->errorInfo[1] ?? 0), [1205, 1213, 1040], true);
    http_response_code($busy ? 503 : 500);
    if ($busy) header('Retry-After: 3');
    error_log('Roznegar request=' . $requestId . ' type=' . get_class($error) . ' code=' . $error->getCode());
    echo json_encode(['message' => $busy ? 'سرور مشغول است؛ درخواست دوباره ارسال می‌شود.' : 'پردازش درخواست انجام نشد.', 'requestId' => $requestId], JSON_UNESCAPED_UNICODE);
}
