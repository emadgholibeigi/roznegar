<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/src/Database.php';
require_once dirname(__DIR__) . '/src/Api.php';
if (getenv('ROZNEGAR_TEST_DATABASE') !== '1') exit(1);
$api = new RoznegarApi(roznegarDatabase(roznegarConfig()), []);
$op = ['id' => $argv[2], 'key' => 'settings/theme', 'value' => $argv[3], 'baseRevision' => (int)$argv[4]];
echo json_encode($api->handle('POST', 'sync/push', ['operations' => [$op]], 'Bearer ' . $argv[1], '127.0.0.1'));
