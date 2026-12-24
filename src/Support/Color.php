<?php

declare(strict_types=1);

namespace Tsitsishvili\Documentator\Support;

/**
 * Hex colour parsing and WCAG 2.x contrast maths.
 */
final class Color
{
    /**
     * Lower-case `#rrggbb` for a `#rgb` or `#rrggbb` string, null for anything else.
     */
    public static function normalize(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $hex = strtolower(trim($value));

        if (preg_match('/\A#(?:[0-9a-f]{3}){1,2}\z/', $hex) !== 1) {
            return null;
        }

        return strlen($hex) === 4
            ? '#'.$hex[1].$hex[1].$hex[2].$hex[2].$hex[3].$hex[3]
            : $hex;
    }

    /**
     * Decimal channels such as `225, 29, 72`, for use inside `rgba()`. Expects a valid hex colour.
     */
    public static function triplet(string $hex): string
    {
        $hex = self::normalize($hex) ?? throw new \InvalidArgumentException('Expected a hex colour.');

        return implode(', ', array_map(hexdec(...), str_split(substr($hex, 1), 2)));
    }

    /**
     * Relative luminance, from 0 (black) to 1 (white). Expects a valid hex colour.
     */
    public static function luminance(string $hex): float
    {
        $hex = self::normalize($hex) ?? throw new \InvalidArgumentException('Expected a hex colour.');

        [$red, $green, $blue] = array_map(function (string $pair): float {
            $channel = hexdec($pair) / 255;

            return $channel <= 0.04045 ? $channel / 12.92 : (($channel + 0.055) / 1.055) ** 2.4;
        }, str_split(substr($hex, 1), 2));

        return 0.2126 * $red + 0.7152 * $green + 0.0722 * $blue;
    }

    /**
     * Contrast ratio between two hex colours, from 1 to 21.
     */
    public static function contrast(string $a, string $b): float
    {
        $first = self::luminance($a);
        $second = self::luminance($b);

        return (max($first, $second) + 0.05) / (min($first, $second) + 0.05);
    }
}
