<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Support\Brand;
use Tsitsishvili\Documentator\Support\Color;

it('picks readable button text and drops an unreadable second stop', function (
    ?string $accent, ?string $accent2, ?string $outAccent2, ?string $onAccent,
) {
    $brand = Brand::fromConfig(['accent' => $accent, 'accent_2' => $accent2]);

    expect($brand->accent2)->toBe($outAccent2)->and($brand->onAccent)->toBe($onAccent);
})->with([
    'one dark colour' => ['#e11d48', null, '#e11d48', '#ffffff'],
    'one light colour' => ['#fde047', null, '#fde047', '#000000'],
    'two readable stops' => ['#2563eb', '#7c3aed', '#7c3aed', '#ffffff'],
    'navy to yellow' => ['#1e3a8a', '#fde047', '#1e3a8a', '#ffffff'],
    'second stop without a first' => [null, '#7c3aed', null, null],
    'red to green dips mid-gradient' => ['#ff0000', '#00a000', '#ff0000', '#000000'],
]);

it('keeps button text readable along the whole gradient', function (string $accent, string $accent2) {
    $brand = Brand::fromConfig(['accent' => $accent, 'accent_2' => $accent2]);

    for ($i = 0; $i <= 10; $i++) {
        $background = Color::mix($brand->accent, $brand->accent2, $i / 10);

        expect(Color::contrast($brand->onAccent, $background))->toBeGreaterThanOrEqual(4.5, "at $background");
    }
})->with([
    ['#2563eb', '#7c3aed'],
    ['#ff0000', '#00a000'],
    ['#1e3a8a', '#fde047'],
    ['#00a000', '#ff0000'],
    ['#fde047', '#facc15'],
]);

it('emits nothing for a missing or invalid accent', function (mixed $accent) {
    expect(Brand::fromConfig(['accent' => $accent])->css())->toBe('');
})->with(['red', '#12345', [['#fff']], null, '#fff;}</style><script>alert(1)</script>']);

it('emits the overrides in a fixed format', function () {
    $brand = Brand::fromConfig(['accent' => '#E11D48']);

    expect($brand->accentFgDark)->toMatch('/^#[0-9a-f]{6}$/')
        ->and($brand->accentFgLight)->toMatch('/^#[0-9a-f]{6}$/')
        ->and($brand->css())->toBe(
            ':root,:root[data-theme]{--accent:#e11d48;--accent-2:#e11d48;--on-accent:#ffffff;'
            .'--accent-soft:color-mix(in srgb,var(--accent) 16%,transparent);'
            .'--accent-2-soft:color-mix(in srgb,var(--accent-2) 16%,transparent)}'
            .':root:not([data-theme="light"]){--accent-fg:'.$brand->accentFgDark.';--glow:225, 29, 72}'
            .':root[data-theme="light"]{--accent-fg:'.$brand->accentFgLight.'}'
        );
});

it('makes the glow follow the second stop', function () {
    expect(Brand::fromConfig(['accent' => '#2563eb', 'accent_2' => '#7c3aed'])->css())
        ->toMatch('/:root:not\(\[data-theme="light"\]\)\{[^}]*--glow:124, 58, 237\}/');
});

it('keeps the accent foreground readable on both themes', function (string $accent) {
    $brand = Brand::fromConfig(['accent' => $accent]);

    expect(Color::contrast($brand->accentFgDark, '#1d222d'))->toBeGreaterThanOrEqual(4.5)
        ->and(Color::contrast($brand->accentFgLight, '#eef0f4'))->toBeGreaterThanOrEqual(4.5);
})->with(['#000000', '#1e3a8a', '#e11d48', '#2563eb', '#fde047', '#ffffff']);

it('leaves an accent that is already readable alone', function () {
    expect(Brand::fromConfig(['accent' => '#fde047'])->accentFgDark)->toBe('#fde047')
        ->and(Brand::fromConfig(['accent' => '#1e3a8a'])->accentFgLight)->toBe('#1e3a8a');
});

it('has no accent foreground without an accent', function () {
    $brand = Brand::fromConfig([]);

    expect($brand->accentFgDark)->toBeNull()->and($brand->accentFgLight)->toBeNull();
});

it('measures against the colours the stylesheet uses', function () {
    $dark = themeTokens(':root');
    $light = themeTokens('[data-theme="light"]');

    expect($dark['--text'])->toBe(Brand::DARK_TEXT)
        ->and($dark['--surface'])->toBe(Brand::DARK_SURFACE)
        ->and($light['--text'])->toBe(Brand::LIGHT_TEXT)
        ->and($light['--bg-2'])->toBe(Brand::LIGHT_SURFACE);
});

it('falls back to the light logo and treats blanks as unset', function () {
    $brand = Brand::fromConfig(['logo' => '/img/logo.svg', 'logo_dark' => '', 'favicon' => '  ']);

    expect($brand->logo)->toBe('/img/logo.svg')
        ->and($brand->logoDark)->toBe('/img/logo.svg')
        ->and($brand->favicon)->toBeNull()
        ->and(Brand::fromConfig(null)->logo)->toBeNull();
});
