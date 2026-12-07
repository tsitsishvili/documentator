<?php

declare(strict_types=1);

use Illuminate\Routing\Middleware\ThrottleRequestsWithRedis;
use Illuminate\Support\Facades\Route;
use Tsitsishvili\Documentator\Documentator;

/*
 * Middleware applied through named middleware groups (and removed with
 * withoutMiddleware()) shapes the documented security and error responses the
 * same way route-level middleware does.
 */

function groupOperation(string $uri, string $verb = 'get'): array
{
    return app(Documentator::class)->toOpenApi()['paths'][$uri][$verb];
}

it('documents authentication applied through a middleware group', function () {
    Route::middlewareGroup('backoffice', ['auth']);
    Route::get('api/groups/backoffice', fn () => 'ok')->middleware('backoffice');

    $operation = groupOperation('/api/groups/backoffice');

    expect($operation['security'])->toBe([['default' => []]])
        ->and($operation['responses'])->toHaveKey('401');
});

it('expands nested middleware groups', function () {
    Route::middlewareGroup('managers', ['can:manage']);
    Route::middlewareGroup('backoffice', ['managers']);
    Route::get('api/groups/nested', fn () => 'ok')->middleware('backoffice');

    expect(groupOperation('/api/groups/nested')['responses'])->toHaveKey('403');
});

it('drops middleware a route removes with withoutMiddleware', function () {
    Route::middlewareGroup('backoffice', ['auth']);
    Route::get('api/groups/open', fn () => 'ok')->middleware('backoffice')->withoutMiddleware('auth');
    Route::get('api/groups/direct', fn () => 'ok')->middleware('auth')->withoutMiddleware('auth');

    expect(groupOperation('/api/groups/open'))->not->toHaveKey('security')
        ->and(groupOperation('/api/groups/open')['responses'])->not->toHaveKey('401')
        ->and(groupOperation('/api/groups/direct'))->not->toHaveKey('security');
});

it('excludes routes by middleware inside a group and by the group name', function () {
    config(['documentator.routes.exclude_middleware' => ['internal.docs', 'web']]);
    Route::middlewareGroup('backoffice', ['internal.docs']);

    Route::get('api/groups/kept', fn () => 'ok');
    Route::get('api/groups/member', fn () => 'ok')->middleware('backoffice');
    Route::get('api/groups/named', fn () => 'ok')->middleware('web');

    $paths = app(Documentator::class)->toOpenApi()['paths'];

    expect($paths)->toHaveKey('/api/groups/kept')
        ->not->toHaveKey('/api/groups/member')
        ->not->toHaveKey('/api/groups/named');
});

it('infers a 429 with rate-limit headers from throttle middleware', function () {
    Route::get('api/limited', fn () => 'ok')->middleware('throttle:60,1');
    Route::get('api/limited-redis', fn () => 'ok')->middleware(ThrottleRequestsWithRedis::class.':api');
    Route::get('api/unlimited', fn () => 'ok');

    $response = groupOperation('/api/limited')['responses']['429'] ?? null;

    expect($response)->not->toBeNull()
        ->and($response['description'])->toBe('Too many requests')
        ->and(array_keys($response['headers']))->toBe(['Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'])
        ->and($response['headers']['Retry-After']['schema']['type'])->toBe('integer')
        ->and(groupOperation('/api/limited-redis')['responses'])->toHaveKey('429')
        ->and(groupOperation('/api/unlimited')['responses'])->not->toHaveKey('429');
});

it('infers a 429 when the api group throttles requests', function () {
    // What bootstrap/app.php's ->throttleApi() does.
    Route::pushMiddlewareToGroup('api', 'throttle:api');
    Route::middleware('api')->get('api/grouped-limit', fn () => 'ok');

    expect(groupOperation('/api/grouped-limit')['responses'])->toHaveKey('429');
});
