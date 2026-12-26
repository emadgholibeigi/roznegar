<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/src/Validation.php';
$path = $argv[1] ?? '';
if (!$path || !is_file($path)) throw new RuntimeException('Pass the flattened seed-data fixture path.');
$records = json_decode(file_get_contents($path), true, 64, JSON_THROW_ON_ERROR);
foreach ($records as $key => $value) Validation::operation(['id'=>'11111111-1111-4111-8111-111111111111','key'=>$key,'value'=>$value,'baseRevision'=>0]);
echo 'All app fixture records accepted: '.count($records)."\n";
