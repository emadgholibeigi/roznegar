<?php
declare(strict_types=1);

final class ColorScore
{
    public static function score(string $targetHex, string $createdHex): int
    {
        if (!preg_match('/^[0-9a-f]{6}$/i', $targetHex)
            || !preg_match('/^[0-9a-f]{6}$/i', $createdHex)) {
            throw new InvalidArgumentException('Colors must be six-digit RGB hex values.');
        }

        $first = self::rgbToLab($targetHex);
        $second = self::rgbToLab($createdHex);
        [$l1, $a1, $b1] = $first;
        [$l2, $a2, $b2] = $second;

        $c1 = hypot($a1, $b1);
        $c2 = hypot($a2, $b2);
        $meanC = ($c1 + $c2) / 2;
        $meanC7 = $meanC ** 7;
        $twentyFive7 = 25 ** 7;
        $g = 0.5 * (1 - sqrt($meanC7 / ($meanC7 + $twentyFive7)));
        $adjustedA1 = (1 + $g) * $a1;
        $adjustedA2 = (1 + $g) * $a2;
        $adjustedC1 = hypot($adjustedA1, $b1);
        $adjustedC2 = hypot($adjustedA2, $b2);
        $h1 = self::hueAngle($adjustedA1, $b1);
        $h2 = self::hueAngle($adjustedA2, $b2);

        $deltaL = $l2 - $l1;
        $deltaC = $adjustedC2 - $adjustedC1;
        $deltaHue = $h2 - $h1;
        if ($adjustedC1 * $adjustedC2 === 0.0) {
            $deltaHue = 0;
        } elseif ($deltaHue > 180) {
            $deltaHue -= 360;
        } elseif ($deltaHue < -180) {
            $deltaHue += 360;
        }
        $deltaH = 2 * sqrt($adjustedC1 * $adjustedC2) * sin(self::radians($deltaHue / 2));
        $meanL = ($l1 + $l2) / 2;
        $meanAdjustedC = ($adjustedC1 + $adjustedC2) / 2;
        $meanHue = self::meanHue($h1, $h2, $adjustedC1, $adjustedC2);
        $meanHueRadians = self::radians($meanHue);
        $t = 1
            - 0.17 * cos(self::radians($meanHue - 30))
            + 0.24 * cos(2 * $meanHueRadians)
            + 0.32 * cos(3 * $meanHueRadians + self::radians(6))
            - 0.20 * cos(4 * $meanHueRadians - self::radians(63));
        $deltaTheta = 30 * exp(-((($meanHue - 275) / 25) ** 2));
        $meanAdjustedC7 = $meanAdjustedC ** 7;
        $rC = 2 * sqrt($meanAdjustedC7 / ($meanAdjustedC7 + $twentyFive7));
        $lOffset = $meanL - 50;
        $sL = 1 + 0.015 * $lOffset ** 2 / sqrt(20 + $lOffset ** 2);
        $sC = 1 + 0.045 * $meanAdjustedC;
        $sH = 1 + 0.015 * $meanAdjustedC * $t;
        $rT = -sin(self::radians(2 * $deltaTheta)) * $rC;
        $normalizedL = $deltaL / $sL;
        $normalizedC = $deltaC / $sC;
        $normalizedH = $deltaH / $sH;
        $deltaE = sqrt(
            $normalizedL ** 2
            + $normalizedC ** 2
            + $normalizedH ** 2
            + $rT * $normalizedC * $normalizedH
        );

        if ($deltaE < 0.000001) {
            return 100;
        }
        return max(0, min(100, (int) round(100 * exp(-$deltaE / 22))));
    }

    /** @return array{float, float, float} */
    private static function rgbToLab(string $hex): array
    {
        $value = hexdec($hex);
        $r = self::srgbToLinear((($value >> 16) & 255) / 255);
        $g = self::srgbToLinear((($value >> 8) & 255) / 255);
        $b = self::srgbToLinear(($value & 255) / 255);
        $x = ($r * 0.4124564 + $g * 0.3575761 + $b * 0.1804375) / 0.95047;
        $y = $r * 0.2126729 + $g * 0.7151522 + $b * 0.072175 / 1.0;
        $z = ($r * 0.0193339 + $g * 0.119192 + $b * 0.9503041) / 1.08883;
        $fx = self::xyzChannel($x);
        $fy = self::xyzChannel($y);
        $fz = self::xyzChannel($z);

        return [116 * $fy - 16, 500 * ($fx - $fy), 200 * ($fy - $fz)];
    }

    private static function srgbToLinear(float $channel): float
    {
        return $channel <= 0.04045
            ? $channel / 12.92
            : (($channel + 0.055) / 1.055) ** 2.4;
    }

    private static function xyzChannel(float $channel): float
    {
        $delta = 6 / 29;
        return $channel > $delta ** 3
            ? $channel ** (1 / 3)
            : $channel / (3 * $delta ** 2) + 4 / 29;
    }

    private static function hueAngle(float $a, float $b): float
    {
        $angle = atan2($b, $a) * 180 / M_PI;
        return $angle < 0 ? $angle + 360 : $angle;
    }

    private static function meanHue(float $h1, float $h2, float $c1, float $c2): float
    {
        if ($c1 * $c2 === 0.0) {
            return $h1 + $h2;
        }
        $difference = abs($h1 - $h2);
        if ($difference <= 180) {
            return ($h1 + $h2) / 2;
        }
        return $h1 + $h2 < 360
            ? ($h1 + $h2 + 360) / 2
            : ($h1 + $h2 - 360) / 2;
    }

    private static function radians(float $degrees): float
    {
        return $degrees * M_PI / 180;
    }
}
