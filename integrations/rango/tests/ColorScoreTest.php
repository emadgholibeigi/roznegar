<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/ColorScore.php';

function assertSameValue(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($message . ': expected ' . var_export($expected, true)
            . ', got ' . var_export($actual, true));
    }
}

function assertTrue(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

assertSameValue(100, ColorScore::score('42A5F5', '42A5F5'), 'Exact color scores 100');
assertTrue(ColorScore::score('000000', 'FFFFFF') < 100, 'Distinct colors score lower');
assertTrue(
    ColorScore::score('56A76A', 'B63F79') === ColorScore::score('B63F79', '56A76A'),
    'CIEDE2000 score is symmetric'
);

try {
    ColorScore::score('bad', 'FFFFFF');
    throw new RuntimeException('Invalid hex color was accepted.');
} catch (InvalidArgumentException) {
}

echo "PHP color scoring tests passed.\n";
