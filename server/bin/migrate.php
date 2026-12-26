<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/src/Database.php';
$pdo = roznegarDatabase(roznegarConfig());
$sql = file_get_contents(dirname(__DIR__) . '/schema.sql');
$sql = preg_replace('/^\s*--[^\r\n]*(?:\r?\n|$)/m', '', $sql);
foreach (explode(';', $sql) as $statement) if (trim($statement) !== '') $pdo->exec($statement);
fwrite(STDOUT, "Roznegar schema version 1 installed.\n");
