<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/Api.php';

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
header('Cache-Control: no-store');

// Browser clients are optional, but when the API is called from a web form
// it must expose only an explicitly configured origin. Never combine a
// wildcard origin with bearer credentials.
$origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
$allowedOrigin = trim((string) (getenv('RANGO_ALLOWED_ORIGIN') ?: ''));
if ($origin !== '' && $allowedOrigin !== '' && hash_equals($allowedOrigin, $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Authorization, Content-Type');
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    // Do not acknowledge an unconfigured cross-origin preflight. Native
    // clients do not send OPTIONS, while browsers receive a clear denial.
    http_response_code($origin !== '' && $allowedOrigin !== '' && hash_equals($allowedOrigin, $origin)
        ? 204
        : 403);
    exit;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST, OPTIONS');
    http_response_code(405);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'error' => 'method_not_allowed',
        'message' => 'This method is not supported.',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
$route = trim((string) ($_GET['route'] ?? ''), '/');
$headers = function_exists('getallheaders') ? getallheaders() : [];
$normalizedHeaders = [];
foreach ($headers as $key => $value) {
    $normalizedHeaders[strtolower((string) $key)] = (string) $value;
}
if (!isset($normalizedHeaders['authorization']) &&
    isset($_SERVER['HTTP_AUTHORIZATION'])) {
    $normalizedHeaders['authorization'] = (string) $_SERVER['HTTP_AUTHORIZATION'];
}

try {
    $privateConfig = dirname(__DIR__) . '/config.php';
    $config = is_file($privateConfig) ? require $privateConfig : [];
    if (!is_array($config)) {
        throw new RuntimeException('Private database configuration is invalid.');
    }
    $host = (string) ($config['host'] ?? '');
    $database = (string) ($config['database'] ?? '');
    $username = (string) ($config['username'] ?? '');
    $password = $config['password'] ?? null;
    if ($host === '') $host = getenv('DB_HOST') ?: 'localhost';
    if ($database === '') $database = getenv('DB_NAME') ?: '';
    if ($username === '') $username = getenv('DB_USER') ?: '';
    if ($password === null) $password = getenv('DB_PASSWORD');
    if ($database === '' || $username === '' || $password === false || $password === null) {
        throw new RuntimeException('Database environment is not configured.');
    }
    $pdo = new PDO(
        "mysql:host={$host};dbname={$database};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 3,
        ]
    );
    $api = new Api($pdo);
    $api->handle(
        $method,
        $route,
        $normalizedHeaders,
        file_get_contents('php://input') ?: ''
    );
} catch (Throwable $error) {
    error_log('Rango API failure: ' . $error->getMessage());
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode([
        'error' => 'server_error',
        'message' => 'The server could not process the request.',
    ], JSON_UNESCAPED_UNICODE);
}
