<?php
declare(strict_types=1);
function roznegarConfig(): array {
    $path = getenv('ROZNEGAR_CONFIG') ?: dirname(__DIR__) . '/config.php';
    $config = is_file($path) ? require $path : [];
    if (!is_array($config)) throw new RuntimeException('Invalid private configuration.');
    return $config + [
        'host' => getenv('ROZNEGAR_DB_HOST') ?: '127.0.0.1',
        'port' => (int)(getenv('ROZNEGAR_DB_PORT') ?: 3306),
        'database' => getenv('ROZNEGAR_DB_NAME') ?: '',
        'username' => getenv('ROZNEGAR_DB_USER') ?: '',
        'password' => getenv('ROZNEGAR_DB_PASSWORD') ?: '',
        'allowed_origins' => array_filter(explode(',', getenv('ROZNEGAR_ALLOWED_ORIGINS') ?: 'https://localhost')),
        'session_days' => 90,
    ];
}
function roznegarDatabase(array $config): PDO {
    if (!$config['database'] || !$config['username'] || !$config['password']) throw new RuntimeException('Private database configuration is missing.');
    $pdo = new PDO("mysql:host={$config['host']};port={$config['port']};dbname={$config['database']};charset=utf8mb4", $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
    ]);
    $pdo->exec("SET time_zone = '+00:00'");
    $pdo->exec('SET SESSION innodb_lock_wait_timeout = 5');
    return $pdo;
}
