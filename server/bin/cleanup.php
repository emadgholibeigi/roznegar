<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
umask(0077);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('error_log', dirname(__DIR__) . '/maintenance.log');
require_once dirname(__DIR__) . '/src/Database.php';
try {
    $pdo = roznegarDatabase(roznegarConfig());
    // Bounded deletes keep maintenance short on shared hosting. Never remove sync tombstones.
    $sessions = $pdo->exec('DELETE FROM roznegar_sessions WHERE expires_at < UTC_TIMESTAMP() LIMIT 5000');
    $buckets = $pdo->exec('DELETE FROM roznegar_rate_limits WHERE expires_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY) LIMIT 5000');
    $receipts = $pdo->exec('DELETE FROM roznegar_operations WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY) LIMIT 5000');
    // Silent stdout/stderr avoids automatic cron email; diagnostics remain in the private release directory.
    error_log("Cleanup completed: sessions={$sessions}, buckets={$buckets}, receipts={$receipts}");
} catch (Throwable $error) {
    error_log('Cleanup failed: ' . get_class($error) . ' code=' . $error->getCode());
    exit(1);
}
