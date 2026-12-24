<?php

declare(strict_types=1);

namespace Tsitsishvili\Documentator\Http\Controllers;

use Illuminate\Http\Response;

/**
 * Serves the built-in UI's static assets straight from the package, so the host
 * app doesn't have to publish anything. Only the whitelisted files are exposed.
 */
final class AssetController
{
    private const ASSETS = [
        'app.css' => 'text/css; charset=utf-8',
        'core.js' => 'text/javascript; charset=utf-8',
        'app.js' => 'text/javascript; charset=utf-8',
        'snippets.js' => 'text/javascript; charset=utf-8',
        'overview.js' => 'text/javascript; charset=utf-8',
        'webhooks.js' => 'text/javascript; charset=utf-8',
        'theme.js' => 'text/javascript; charset=utf-8',
    ];

    public function show(string $asset): Response
    {
        abort_unless(array_key_exists($asset, self::ASSETS), 404);

        $path = __DIR__.'/../../../resources/ui/'.$asset;

        abort_unless(is_file($path), 404);

        return new Response((string) file_get_contents($path), 200, [
            'Content-Type' => self::ASSETS[$asset],
            // private: the docs middleware ("web") sets session cookies on this response.
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
