<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Support\Color;

it('keeps every dark token value', function () {
    expect(themeTokens(':root'))->toEqual([
        'color-scheme' => 'dark',
        '--bg' => '#11141b', '--bg-2' => '#171b24',
        '--surface' => '#1d222d', '--surface-2' => '#232a36', '--surface-3' => '#2d3543',
        '--border' => 'rgba(230, 236, 247, .09)', '--border-strong' => 'rgba(230, 236, 247, .17)',
        '--border-control' => 'var(--border-strong)', '--border-control-quiet' => 'var(--border)',
        '--code-bg' => '#141821',
        '--text' => '#e7ebf3', '--text-2' => '#aab2c2', '--muted' => '#6b7486', '--faint' => '#4a5263',
        '--faint-text' => 'var(--faint)', '--danger-text' => '#ffb3c0',
        '--blue' => '#6aa3ff', '--blue-soft' => 'rgba(77, 141, 255, .16)',
        '--green' => '#35d3a1', '--green-soft' => 'rgba(47, 212, 163, .16)',
        '--amber' => '#f5c365', '--violet' => '#b9a6ff', '--tok-key' => '#82b1ff',
        '--accent' => '#6aa3ff', '--accent-2' => '#35d3a1',
        '--accent-soft' => 'var(--blue-soft)', '--accent-2-soft' => 'var(--green-soft)',
        '--accent-fg' => 'var(--accent)', '--on-accent' => '#06251c',
        '--grad' => 'linear-gradient(125deg, var(--accent), var(--accent-2))',
        '--get' => '#2fd4a3', '--post' => '#4d8dff', '--query' => '#a77bf3',
        '--put' => 'var(--amber)', '--patch' => 'var(--violet)', '--delete' => '#f4527a', '--hook' => '#4cc9f0', '--m' => 'var(--muted)',
        '--shadow-sm' => '0 1px 2px rgba(0, 0, 0, .36)',
        '--shadow' => '0 10px 28px -16px rgba(0, 0, 0, .62), 0 1px 5px rgba(0, 0, 0, .28)',
        '--shadow-lg' => '0 28px 70px -22px rgba(0, 0, 0, .7)',
        '--lift' => 'inset 0 1px 0 rgba(255, 255, 255, .05)',
        '--ring' => '0 0 0 3px var(--accent-soft)',
        '--scrim' => 'rgba(3, 5, 9, .62)',
        '--glow' => '47, 212, 163', '--sheen' => '255, 255, 255',
        '--mono' => 'ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code", Menlo, Consolas, monospace',
        '--sans' => 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        '--rail' => '290px', '--console' => '440px', '--topbar' => '58px',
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
    foreach (['--get', '--post', '--query', '--put', '--patch', '--delete', '--hook'] as $fg) {
        foreach (['--surface', '--bg-2'] as $bg) {
            expect(Color::contrast($t[$fg], $t[$bg]))->toBeGreaterThanOrEqual(4.5, "$fg on $bg");
        }
    }
    expect(Color::contrast($t['--on-accent'], $t['--accent']))->toBeGreaterThanOrEqual(4.5)
        ->and(Color::contrast($t['--on-accent'], $t['--accent-2']))->toBeGreaterThanOrEqual(4.5)
        ->and(Color::contrast($t['--border-control'], $t['--surface']))->toBeGreaterThanOrEqual(3.0);
});
