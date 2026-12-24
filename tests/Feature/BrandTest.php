<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Support\Brand;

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
]);

it('emits nothing for a missing or invalid accent', function (mixed $accent) {
    expect(Brand::fromConfig(['accent' => $accent])->css())->toBe('');
})->with(['red', '#12345', [['#fff']], null, '#fff;}</style><script>alert(1)</script>']);

it('emits the overrides in a fixed format', function () {
    expect(Brand::fromConfig(['accent' => '#E11D48'])->css())->toBe(
        ':root,:root[data-theme]{--accent:#e11d48;--accent-2:#e11d48;--on-accent:#ffffff;'
        .'--accent-soft:color-mix(in srgb,var(--accent) 16%,transparent);'
        .'--accent-2-soft:color-mix(in srgb,var(--accent-2) 16%,transparent);'
        .'--accent-fg:color-mix(in srgb,var(--accent) 70%,var(--text))}'
        .':root:not([data-theme="light"]){--glow:225, 29, 72}'
    );
});

it('makes the glow follow the second stop', function () {
    expect(Brand::fromConfig(['accent' => '#2563eb', 'accent_2' => '#7c3aed'])->css())
        ->toEndWith(':root:not([data-theme="light"]){--glow:124, 58, 237}');
});

it('falls back to the light logo and treats blanks as unset', function () {
    $brand = Brand::fromConfig(['logo' => '/img/logo.svg', 'logo_dark' => '', 'favicon' => '  ']);

    expect($brand->logo)->toBe('/img/logo.svg')
        ->and($brand->logoDark)->toBe('/img/logo.svg')
        ->and($brand->favicon)->toBeNull()
        ->and(Brand::fromConfig(null)->logo)->toBeNull();
});
