<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Tsitsishvili\Documentator\Documentator;

afterEach(function () {
    // The auth gate is static state; reset it so it can't leak between tests.
    Documentator::auth(fn () => true);
});

it('serves the built-in explorer shell by default', function () {
    $response = $this->get('/docs');

    $response->assertOk();
    expect($response->getContent())
        ->toContain('id="app"')
        ->toContain('/docs/assets/app.js')
        ->toContain('openapi.json');
});

it('passes the configured auth storage mode to the built-in explorer', function () {
    config(['documentator.ui.auth_storage' => 'session']);

    $response = $this->get('/docs');

    $response->assertOk();
    expect($response->getContent())->toContain('authStorage: "session"');
});

it('uses memory auth storage by default', function () {
    $response = $this->get('/docs');

    $response->assertOk();
    expect($response->getContent())->toContain('authStorage: "memory"');
});

it('serves the built-in CSS and JS assets', function () {
    $css = $this->get('/docs/assets/app.css')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/css; charset=utf-8');

    // The "web" group sets session cookies here, so shared caches must not store it.
    expect($css->headers->get('Cache-Control'))->toContain('private')->not->toContain('public');

    $this->get('/docs/assets/app.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');

    $this->get('/docs/assets/core.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');

    $this->get('/docs/assets/snippets.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');

    $this->get('/docs/assets/overview.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');

    $this->get('/docs/assets/webhooks.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');
});

it('ships persistent filters and virtualized sidebar assets', function () {
    $entry = $this->get('/docs/assets/app.js')
        ->assertOk()
        ->getContent();
    $core = $this->get('/docs/assets/core.js')
        ->assertOk()
        ->getContent();
    $css = $this->get('/docs/assets/app.css')
        ->assertOk()
        ->getContent();

    expect($entry)
        ->toContain('core.js')
        ->toContain('snippets.js')
        ->and($core)
        ->toContain('collapsedGroups')
        ->toContain("store.set('method'")
        ->toContain('renderVirtualNav')
        ->toContain('NAV_OVERSCAN')
        ->toContain("'query'")
        ->toContain('query: 1')
        ->not->toContain('All sections')
        ->and($css)
        ->toContain('.nav__spacer')
        ->toContain('contain: layout style paint');
});

it('ships streaming schema and TypeScript snippet support', function () {
    $core = $this->get('/docs/assets/core.js')
        ->assertOk()
        ->getContent();
    $snippets = $this->get('/docs/assets/snippets.js')
        ->assertOk()
        ->getContent();

    expect($core)
        ->toContain('media.schema || media.itemSchema')
        ->toContain('Streaming item schema')
        ->and($snippets)
        ->toContain('ReadableStream<Uint8Array>')
        ->toContain('resInfo.streaming');
});

it('serves configured sections on separate paths with split OpenAPI documents', function () {
    config([
        'documentator.routes.match' => ['api/*', 'app/*'],
        'documentator.grouping.sections' => [
            'api' => 'API',
            'app' => 'App',
        ],
    ]);

    Route::get('api/ping', fn () => 'pong');
    Route::get('app/ping', fn () => 'pong');

    $this->get('/docs')->assertRedirect('/docs/api');
    $this->get('/docs/missing')->assertNotFound();

    $shell = $this->get('/docs/api')->assertOk()->getContent();

    expect($shell)
        ->toContain('docs\/api\/openapi.json')
        ->toContain('"label":"API"')
        ->toContain('"label":"App"');

    $api = $this->getJson('/docs/api/openapi.json')->assertOk()->json();
    $app = $this->getJson('/docs/app/openapi.json')->assertOk()->json();

    expect($api['x-documentator-section'])->toBe('API')
        ->and($api['paths'])->toHaveKey('/api/ping')
        ->and($api['paths'])->not->toHaveKey('/app/ping')
        ->and($app['x-documentator-section'])->toBe('App')
        ->and($app['paths'])->toHaveKey('/app/ping')
        ->and($app['paths'])->not->toHaveKey('/api/ping');
});

it('rejects asset names outside the whitelist', function () {
    $this->get('/docs/assets/secrets.env')->assertNotFound();
});

it('embeds Scalar when the driver is switched', function () {
    config(['documentator.ui.driver' => 'scalar']);

    $response = $this->get('/docs');

    $response->assertOk();
    expect($response->getContent())->toContain('id="api-reference"');
});

it('forbids docs access when the auth gate denies it', function () {
    Documentator::auth(fn () => false);

    $this->get('/docs')->assertForbidden();
    $this->get('/docs/openapi.json')->assertForbidden();
});

it('passes the request to the auth gate', function () {
    Documentator::auth(fn ($request) => $request->query('token') === 'secret');

    $this->get('/docs')->assertForbidden();
    $this->get('/docs?token=secret')->assertOk();
});

it('loads the theme script before the stylesheet with the default theme', function () {
    $html = $this->get('/docs')->assertOk()->getContent();

    expect($html)->toContain('data-theme-default="auto"')
        // A blocking classic script: no defer, async or type="module".
        ->toMatch('#<script src="[^"]*/docs/assets/theme\.js\?v=\d+"></script>#')
        ->and(strpos($html, '/docs/assets/theme.js'))->toBeLessThan(strpos($html, '/docs/assets/app.css'));
});

it('passes the configured default theme and rejects unknown values', function (mixed $configured, string $expected) {
    config(['documentator.ui.theme' => $configured]);

    expect($this->get('/docs')->getContent())->toContain('data-theme-default="'.$expected.'"');
})->with([['light', 'light'], ['dark', 'dark'], ['sepia', 'auto'], [null, 'auto']]);

it('serves the theme script', function () {
    $this->get('/docs/assets/theme.js')
        ->assertOk()
        ->assertHeader('Content-Type', 'text/javascript; charset=utf-8');
});

it('ships no brand overrides by default', function () {
    expect($this->get('/docs')->getContent())
        ->not->toContain('--accent:')->not->toContain('rel="icon"')
        ->toContain('logo: null');
});

it('emits configured branding into the shell', function () {
    config(['documentator.ui.brand' => [
        'accent' => '#e11d48', 'logo' => '/img/logo.svg', 'favicon' => '/favicon.svg',
    ]]);
    $html = $this->get('/docs')->getContent();

    expect($html)->toContain('--accent:#e11d48')
        ->toContain('<link rel="icon" href="/favicon.svg">')
        ->toContain('logo: "\/img\/logo.svg"')
        ->toContain('logoDark: "\/img\/logo.svg"')
        ->and(strpos($html, '--accent:#e11d48'))->toBeGreaterThan(strpos($html, '/docs/assets/app.css'));
});

it('drops an invalid accent and leaves Scalar unbranded', function () {
    config(['documentator.ui.brand.accent' => '#fff;}</style><script>alert(1)</script>']);
    expect($this->get('/docs')->getContent())->not->toContain('--accent:')->not->toContain('alert(1)');

    config(['documentator.ui.brand.accent' => '#e11d48', 'documentator.ui.driver' => 'scalar']);
    expect($this->get('/docs')->getContent())->not->toContain('--accent:');
});
