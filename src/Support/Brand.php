<?php

declare(strict_types=1);

namespace Tsitsishvili\Documentator\Support;

/**
 * Explorer branding taken from config('documentator.ui.brand').
 */
final readonly class Brand
{
    // Each theme's text colour and reference surface, as in resources/ui/app.css.
    public const DARK_TEXT = '#e7ebf3';

    public const DARK_SURFACE = '#1d222d';

    public const LIGHT_TEXT = '#141a26';

    public const LIGHT_SURFACE = '#eef0f4';

    private function __construct(
        public ?string $accent,
        public ?string $accent2,
        public ?string $onAccent,
        public ?string $accentFgDark,
        public ?string $accentFgLight,
        public ?string $logo,
        public ?string $logoDark,
        public ?string $favicon,
    ) {}

    public static function fromConfig(mixed $config): self
    {
        $config = is_array($config) ? $config : [];

        $accent = Color::normalize($config['accent'] ?? null);
        $accent2 = null;
        $onAccent = null;

        if ($accent !== null) {
            $accent2 = Color::normalize($config['accent_2'] ?? null) ?? $accent;
            [$onAccent, $contrast] = self::textOn($accent, $accent2);

            // No text colour is readable along the whole gradient: drop the second stop.
            if ($contrast < 4.5) {
                $accent2 = $accent;
                [$onAccent] = self::textOn($accent, $accent2);
            }
        }

        $logo = self::path($config['logo'] ?? null);

        return new self(
            $accent,
            $accent2,
            $onAccent,
            $accent === null ? null : self::foreground($accent, self::DARK_TEXT, self::DARK_SURFACE),
            $accent === null ? null : self::foreground($accent, self::LIGHT_TEXT, self::LIGHT_SURFACE),
            $logo,
            self::path($config['logo_dark'] ?? null) ?? $logo,
            self::path($config['favicon'] ?? null),
        );
    }

    /**
     * CSS overriding the accent tokens, empty without a valid accent. Every
     * interpolated value comes out of Color, so it is safe to emit unescaped.
     */
    public function css(): string
    {
        if ($this->accent === null || $this->accent2 === null) {
            return '';
        }

        return ':root,:root[data-theme]{'
            ."--accent:{$this->accent};--accent-2:{$this->accent2};--on-accent:{$this->onAccent};"
            .'--accent-soft:color-mix(in srgb,var(--accent) 16%,transparent);'
            .'--accent-2-soft:color-mix(in srgb,var(--accent-2) 16%,transparent)}'
            // The light theme keeps its quiet glow.
            .":root:not([data-theme=\"light\"]){--accent-fg:{$this->accentFgDark};--glow:".Color::triplet($this->accent2).'}'
            .":root[data-theme=\"light\"]{--accent-fg:{$this->accentFgLight}}";
    }

    /**
     * Black or white, whichever reads better on the worst point of the
     * gradient. Luminance is not linear along an sRGB gradient, so the middle
     * can be darker than both stops: sample it in tenths, stops included.
     *
     * @return array{string, float} the text colour and its lowest contrast
     */
    private static function textOn(string $first, string $second): array
    {
        $black = 21.0;
        $white = 21.0;

        for ($step = 0; $step <= 10; $step++) {
            $background = Color::mix($first, $second, $step / 10);
            $black = min($black, Color::contrast('#000000', $background));
            $white = min($white, Color::contrast('#ffffff', $background));
        }

        return $black > $white ? ['#000000', $black] : ['#ffffff', $white];
    }

    /**
     * The accent, moved toward the theme's text colour in tenths until it
     * reads at 4.5:1 on the theme's surface.
     */
    private static function foreground(string $accent, string $text, string $surface): string
    {
        for ($step = 0; $step < 10; $step++) {
            $colour = Color::mix($accent, $text, $step / 10);

            if (Color::contrast($colour, $surface) >= 4.5) {
                return $colour;
            }
        }

        return $text;
    }

    private static function path(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : '';

        return $value === '' ? null : $value;
    }
}
