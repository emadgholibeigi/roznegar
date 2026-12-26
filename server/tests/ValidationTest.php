<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/src/Validation.php';
function check(bool $value, string $label): void { if (!$value) throw new RuntimeException($label); echo "PASS $label\n"; }
function invalid(callable $fn, string $label): void { try { $fn(); } catch (ApiFault) { check(true, $label); return; } throw new RuntimeException($label); }
check(Validation::phone('+98 912 345 6789') === '09123456789', 'international phone normalization');
check(Validation::phone('۰۹۱۲۳۴۵۶۷۸۹') === '09123456789', 'Persian phone normalization');
check(Validation::phone('٠٩١٢٣٤٥٦٧٨٩') === '09123456789', 'Arabic phone normalization');
invalid(fn() => Validation::phone('123'), 'invalid phone rejected');
invalid(fn() => Validation::password('short'), 'weak password rejected');
invalid(fn() => Validation::password(str_repeat('a', 73)), 'bcrypt truncation prevented');
invalid(fn() => Validation::password("abc\0defgh"), 'null byte rejected');
$op = ['id' => '11111111-1111-4111-8111-111111111111', 'key' => 'settings/theme', 'value' => 'dark', 'baseRevision' => 0];
check(Validation::operation($op)['value'] === 'dark', 'valid settings accepted');
invalid(fn() => Validation::operation([...$op, 'key' => 'settings/__proto__']), 'unknown settings rejected');
invalid(fn() => Validation::operation([...$op, 'key' => 'tasks/../../config']), 'invalid record key rejected');
invalid(fn() => Validation::operation([...$op, 'key' => 'tasks/a', 'value' => ['id' => 'other']]), 'mismatched record id rejected');
invalid(fn() => Validation::operation([...$op, 'key' => 'notes/a', 'value' => ['id' => 'a', 'content' => str_repeat('x', 65537)]]), 'oversized record rejected');
invalid(fn() => Validation::operation([...$op, 'baseRevision' => -1]), 'negative revision rejected');
check(Validation::operation([...$op, 'key' => 'tasks/a', 'value' => null])['value'] === null, 'deletion accepted');
