<?php

declare(strict_types=1);

namespace Tsitsishvili\Documentator\Extraction\Support;

use Illuminate\Contracts\Container\Container;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Routing\Route;
use Illuminate\Routing\Router;
use Illuminate\Support\Str;

/**
 * The middleware a route actually runs, as written in the app: named middleware
 * groups are expanded (recursively, after the group name itself) and anything
 * removed with withoutMiddleware() is dropped. Entries keep their alias form
 * (`auth:sanctum`, not the resolved class) so configured alias patterns match.
 */
final class RouteMiddleware
{
    public function __construct(private readonly Router $router, Container $container)
    {
        if ($container->bound(HttpKernel::class) && ! $container->resolved(HttpKernel::class)) {
            $this->registerKernelMiddleware($container);
        }
    }

    /**
     * @return array<int, string>
     */
    public function for(Route $route): array
    {
        $middleware = $this->expand(array_filter($route->gatherMiddleware(), 'is_string'));
        $excluded = $route->excludedMiddleware();

        if ($excluded !== []) {
            // Laravel's own resolver decides what an exclusion removes (aliases, classes, subclasses).
            $middleware = array_filter(
                $middleware,
                fn (string $name): bool => $this->router->resolveMiddleware([$name], $excluded) !== [],
            );
        }

        return array_values(array_unique($middleware));
    }

    /**
     * Whether the route runs middleware that is, or extends, the given class,
     * however it was registered (alias, class name, or inside a group).
     *
     * @param  class-string  $class
     */
    public function uses(Route $route, string $class): bool
    {
        $aliases = $this->router->getMiddleware();

        foreach ($this->for($route) as $middleware) {
            $name = Str::before($middleware, ':');

            if (is_a($aliases[$name] ?? $name, $class, true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * The app's middleware groups and aliases reach the router only when the
     * HTTP kernel is resolved, which a console command (export, check) may never
     * do. Resolve it so the CLI sees what HTTP requests see, then re-apply what
     * was registered on the router directly, as it would be after a request
     * resolved the kernel first: the kernel's sync replaces same-named entries.
     */
    private function registerKernelMiddleware(Container $container): void
    {
        $groups = $this->router->getMiddlewareGroups();
        $aliases = $this->router->getMiddleware();

        $container->make(HttpKernel::class);

        foreach ($groups as $group => $middleware) {
            foreach ($middleware as $name) {
                $this->router->pushMiddlewareToGroup($group, $name);
            }
        }

        foreach ($aliases as $alias => $class) {
            $this->router->aliasMiddleware($alias, $class);
        }
    }

    /**
     * @param  array<int, string>  $middleware
     * @return array<int, string>
     */
    private function expand(array $middleware): array
    {
        $groups = $this->router->getMiddlewareGroups();
        $expanded = [];

        foreach ($middleware as $name) {
            $expanded[] = $name;

            if (isset($groups[$name])) {
                array_push($expanded, ...$this->expand(array_filter($groups[$name], 'is_string')));
            }
        }

        return $expanded;
    }
}
