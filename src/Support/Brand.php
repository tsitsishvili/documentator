<?php

declare(strict_types=1);

namespace Tsitsishvili\Documentator\Support;

/**
 * Explorer branding taken from config('documentator.ui.brand').
 */
final readonly class Brand
{
    private function __construct(
        public ?string $accent,
        public ?string $accent2,
        public ?string $onAccent,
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

            // No text colour is readable across both stops: drop the second one.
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
            .'--accent-2-soft:color-mix(in srgb,var(--accent-2) 16%,transparent);'
            .'--accent-fg:color-mix(in srgb,var(--accent) 70%,var(--text))}'
            // The light theme keeps its quiet glow.
            .':root:not([data-theme="light"]){--glow:'.Color::triplet($this->accent2).'}';
    }

    /**
     * Black or white, whichever reads better on the worse of the two stops.
     *
     * @return array{string, float} the text colour and its lowest contrast
     */
    private static function textOn(string $first, string $second): array
    {
        $black = min(Color::contrast('#000000', $first), Color::contrast('#000000', $second));
        $white = min(Color::contrast('#ffffff', $first), Color::contrast('#ffffff', $second));

        return $black > $white ? ['#000000', $black] : ['#ffffff', $white];
    }

    private static function path(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : '';

        return $value === '' ? null : $value;
    }
}
