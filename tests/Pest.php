<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Tests\TestCase;

uses(TestCase::class)->in(__DIR__);

/**
 * @return array<string, string>
 */
function themeTokens(string $selector): array
{
    $css = (string) file_get_contents(__DIR__.'/../resources/ui/app.css');
    $css = (string) preg_replace('~/\*.*?\*/~s', '', $css);

    preg_match('/(?:^|\})\s*'.preg_quote($selector, '/').'\s*\{([^}]*)\}/', $css, $rule);
    preg_match_all('/(?:^|;)\s*(--[\w-]+|color-scheme)\s*:\s*([^;]+)/', $rule[1] ?? '', $declarations);

    return array_map('trim', array_combine($declarations[1], $declarations[2]));
}
