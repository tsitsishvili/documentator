<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Support\Color;

/**
 * @return array<string, string>
 */
function themeTokens(string $selector): array
{
    $css = (string) file_get_contents(__DIR__.'/../../resources/ui/app.css');
    $css = (string) preg_replace('~/\*.*?\*/~s', '', $css);

    preg_match('/(?:^|\})\s*'.preg_quote($selector, '/').'\s*\{([^}]*)\}/', $css, $rule);
    preg_match_all('/(?:^|;)\s*(--[\w-]+|color-scheme)\s*:\s*([^;]+)/', $rule[1] ?? '', $declarations);

    return array_map('trim', array_combine($declarations[1], $declarations[2]));
}

it('keeps every dark token value', function () {
    expect(themeTokens(':root'))->toMatchArray([
        '--bg' => '#11141b', '--bg-2' => '#171b24',
        '--surface' => '#1d222d', '--surface-2' => '#232a36', '--surface-3' => '#2d3543',
        '--border' => 'rgba(230, 236, 247, .09)', '--border-strong' => 'rgba(230, 236, 247, .17)',
        '--text' => '#e7ebf3', '--text-2' => '#aab2c2', '--muted' => '#6b7486', '--faint' => '#4a5263',
        '--blue' => '#6aa3ff', '--blue-soft' => 'rgba(77, 141, 255, .16)',
        '--green' => '#35d3a1', '--green-soft' => 'rgba(47, 212, 163, .16)',
        '--amber' => '#f5c365', '--violet' => '#b9a6ff',
        '--get' => '#2fd4a3', '--post' => '#4d8dff', '--query' => '#a77bf3', '--delete' => '#f4527a',
        '--accent' => '#6aa3ff', '--accent-2' => '#35d3a1', '--on-accent' => '#06251c',
        '--accent-soft' => 'var(--blue-soft)', '--accent-fg' => 'var(--accent)',
        'color-scheme' => 'dark',
    ]);
});

it('redefines every literal dark colour for the light theme', function () {
    $light = themeTokens('[data-theme="light"]');
    $literal = array_filter(themeTokens(':root'), fn (string $v) => preg_match('/#[0-9a-f]{3,8}\b|rgba?\(\s*\d|^\d+,/i', $v) === 1);

    expect(array_diff(array_keys($literal), array_keys($light)))->toBe([])
        ->and($light['color-scheme'])->toBe('light');
});

it('has no literal colour outside the two token blocks', function () {
    $css = file_get_contents(__DIR__.'/../../resources/ui/app.css');
    $rest = preg_replace('/(:root|\[data-theme="light"\])\s*\{[^}]*\}/', '', $css);

    expect(preg_match_all('/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/', $rest))->toBe(0);
});

it('meets the contrast rule in the light theme', function () {
    $t = themeTokens('[data-theme="light"]');
    $backgrounds = ['--bg', '--bg-2', '--surface', '--surface-2'];

    foreach (['--text', '--text-2', '--muted', '--accent'] as $fg) {
        foreach ($backgrounds as $bg) {
            expect(Color::contrast($t[$fg], $t[$bg]))->toBeGreaterThanOrEqual(4.5, "$fg on $bg");
        }
    }
    foreach (['--get', '--post', '--query', '--put', '--patch', '--delete'] as $fg) {
        foreach (['--surface', '--bg-2'] as $bg) {
            expect(Color::contrast($t[$fg], $t[$bg]))->toBeGreaterThanOrEqual(4.5, "$fg on $bg");
        }
    }
    expect(Color::contrast($t['--on-accent'], $t['--accent']))->toBeGreaterThanOrEqual(4.5)
        ->and(Color::contrast($t['--on-accent'], $t['--accent-2']))->toBeGreaterThanOrEqual(4.5)
        ->and(Color::contrast($t['--border-control'], $t['--surface']))->toBeGreaterThanOrEqual(3.0);
});
