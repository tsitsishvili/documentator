<?php

declare(strict_types=1);
use Tsitsishvili\Documentator\Support\Color;

it('normalizes hex colours and rejects everything else', function (mixed $input, ?string $expected) {
    expect(Color::normalize($input))->toBe($expected);
})->with([
    ['#FFF', '#ffffff'], ['#E11D48', '#e11d48'], [' #e11d48 ', '#e11d48'],
    ['red', null], ['#12345', null], ['e11d48', null], [['#fff'], null], [null, null],
    ['#fff;}</style><script>alert(1)</script>', null],
]);

it('computes WCAG contrast ratios', function () {
    expect(round(Color::contrast('#000000', '#ffffff'), 1))->toBe(21.0)
        ->and(round(Color::contrast('#ffffff', '#ffffff'), 1))->toBe(1.0)
        ->and(round(Color::contrast('#777777', '#ffffff'), 2))->toBe(4.48)
        ->and(Color::contrast('#ffffff', '#777777'))->toBe(Color::contrast('#777777', '#ffffff'));
});

it('splits a hex colour into a decimal RGB triplet', function (string $hex, string $expected) {
    expect(Color::triplet($hex))->toBe($expected);
})->with([
    ['#e11d48', '225, 29, 72'],
    ['#000000', '0, 0, 0'],
    ['#ffffff', '255, 255, 255'],
]);

it('mixes two hex colours by the share of the second', function () {
    expect(Color::mix('#e11d48', '#2563eb', 0.0))->toBe('#e11d48')
        ->and(Color::mix('#e11d48', '#2563eb', 1.0))->toBe('#2563eb')
        ->and(Color::mix('#000000', '#ffffff', 0.5))->toBe('#808080');
});
