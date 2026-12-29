# Documentator

Interactive API documentation for Laravel that mostly writes itself.

Documentator scans your application's routes, FormRequests, API Resources and
controller return types to infer documentation automatically, lets you refine
anything with PHP attributes, and serves an interactive UI — backed by a standard
**OpenAPI 3.2** document — so third parties can browse your endpoints, read
descriptions, and try requests live.

- **Zero-config by default** — point it at `api/*` and you get useful docs.
- **Inference first, overrides last** — FormRequests, inline validation, Data
  objects, Resources, Eloquent models, return statements and PHPDoc do the heavy
  lifting; PHP attributes refine or replace anything.
- **Built-in explorer** — a light and dark UI with no external assets,
  optional logo and accent colour, an overview page, route sections, filters,
  a request playground, auth, snippets, a readable response viewer, and pages
  for webhooks and callbacks. Or switch to [Scalar](https://scalar.com).
- **Standard output** — a plain OpenAPI 3.2 document other tools can consume,
  with response schemas shared by multiple operations hoisted into
  `components/schemas`, including body-bearing HTTP `QUERY` operations.
- **Toolchain compatibility** — keep 3.2 for the UI and export a 3.1 projection
  for downstream tools that have not adopted 3.2 yet. Unsupported `QUERY` or
  streaming constructs produce an actionable report instead of being rewritten.

Requires PHP 8.3+ and Laravel 13. For Laravel 12 or PHP 8.2, use Documentator 2.x.

![Documentator built-in explorer in the dark theme: the POST /api/orders endpoint selected in the sidebar, its documentation with its parameters and request body, and the request panel](docs/images/documentator-ui.jpg)

![The same POST /api/orders page of the built-in explorer in the light theme](docs/images/documentator-ui-light.jpg)

## Installation

```bash
composer require tsitsishvili/documentator
```

Publish the config (optional):

```bash
php artisan vendor:publish --tag=documentator-config
```

### Upgrading

Upgrading from 2.x requires Laravel 13 and PHP 8.3+; nothing else changes. See
the [2.x → 3.0 upgrade guide](UPGRADING.md#upgrading-from-2x-to-30).

Upgrading from 1.x requires OpenAPI 3.2 support across the downstream toolchain.
Follow the [1.x → 2.0 upgrade guide](UPGRADING.md#upgrading-from-1x-to-20) before
changing the Composer constraint or regenerating committed artifacts.

Visit `/docs` to see the interactive UI. The raw spec is at `/docs/openapi.json`.
When `grouping.sections` is configured, each section gets its own UI and split
spec, such as `/docs/api` and `/docs/api/openapi.json`.

## How inference works

For every route matching `config('documentator.routes.match')`, an ordered
pipeline enriches the endpoint:

| Source | Produces |
| --- | --- |
| Route definition | verbs, URI, **typed path params** (numeric constraint / bound-model key → `integer`), name, auth guess from `auth` middleware (including middleware inside named middleware groups, minus `withoutMiddleware()`) |
| Controller/closure PHPDoc | **summary** (first line) and **description** (the rest), so written docblocks become docs |
| FormRequest `rules()` | parameters with types, required, **enums** (`in:`, `Rule::enum`, `Rule::in`), **formats** (email/uuid/date), bounds (`min`/`max`), `regex`→`pattern`, `digits`→integer, `confirmed`→a `_confirmation` field, nullability, **nested** rules (`items.*.id`), **file uploads** → multipart. On GET/HEAD routes these become **query parameters** instead of a body |
| Inline validation / request access | the same rule parsing for literal `$request->validate([...])`, `request()->validate([...])`, `Validator::make(..., [...])` arrays, plus request accessors like `$request->integer('page')`, `$request->boolean('active')`, `$request->query('q')`, and `request('q')`. Validation rules understand escaped dots, `exists`, inline `Rule::exists`, and `Rule::when`. Local PHPDoc tags can refine inline params: `@var`, `@example`, `@default`, `@query`, `@body`, `@ignoreParam` |
| spatie/laravel-data | request/response **Data objects** — typed properties, enums, nested Data, collections, mapped input/output names, and `Optional`/`Lazy` requiredness (optional, auto-detected) |
| spatie/laravel-query-builder | query params from literal `allowedFilters`, `allowedSorts`, `defaultSort`, `allowedIncludes` and `allowedFields` calls, including simple helper methods, ignored filter values, and custom `*QueryBuilder` subclasses (optional, auto-detected from source; no runtime dependency) |
| Laravel Actions | `rules()` on action classes and `handle()` return types for routes pointing at `asController()` (optional, auto-detected; no runtime dependency on the package) |
| Route action return type / return statement | success schemas from all readable return branches: Resource `toArray()` fields (including required vs conditional fields and `array_merge(parent::toArray(), …)`), Laravel 13 `JsonApiResource`, collections/paginators, literal JSON payloads, common response helpers, array-returning services, Data objects, or Eloquent models (as serialized: `$hidden`, `$visible` and `$appends`, or Laravel 13's `#[Hidden]`/`#[Visible]`/`#[Appends]`). Untyped actions are read from the return statement: `new XResource(…)`, `XResource::make(…)`, and `$model->toResource()` / `->toResourceCollection()` resolved through `#[UseResource]`, `#[UseResourceCollection]` or Laravel's resource naming convention. Distinct shapes sharing a status become `oneOf`. Status follows the verb: POST → **201**, DELETE → **204** |
| Control flow | possible errors from literal `abort*` calls, controller/Gate authorization, authorization middleware (`can:`, `->can()`, Laravel 13 `#[Authorize]`, Sanctum abilities, Passport scopes), rate limiting (`throttle` → 429 with `Retry-After` / `X-RateLimit-*` headers), validation, model binding, and recognized Laravel/Symfony HTTP exceptions |
| Generated examples | a representative `example` for every body/parameter — format- and name-aware (`email`→`user@example.com`, `*_url`, `*_name`, dates, enums, …) so the playground starts filled |
| Explicit event contracts | operation callbacks, provider-initiated webhooks, and OpenAPI 3.2 streaming item schemas through PHP attributes |
| PHP attributes | overrides for everything above (runs last) |

```php
/**
 * Create an order.
 *
 * Charges the customer and returns the created order. This summary and
 * description are read straight from the docblock — no attributes needed.
 */
public function store(StoreOrderRequest $request): OrderResource
{
    // Inferred with no attributes: path param {order}, body params from
    // StoreOrderRequest::rules(), a 201 response from OrderResource.
    return new OrderResource(Order::create($request->validated()));
}
```

### HTTP `QUERY`

Register `QUERY` with Laravel's custom-method route support. Documentator emits
the operation under OpenAPI 3.2's standard `query` Path Item field, and treats
the `FormRequest` rules as request content rather than URI query parameters:

```php
Route::match(['QUERY'], '/orders/search', [OrderSearchController::class, 'search']);

public function search(SearchOrdersRequest $request): OrderCollection
{
    return new OrderCollection(Order::search($request->validated()));
}
```

### With spatie/laravel-data

Install [`spatie/laravel-data`](https://github.com/spatie/laravel-data) and any
Data object you type-hint is documented with no extra annotation — request fields
from the argument, response schema from the return type:

```php
public function store(CreateOrderData $data): OrderData
{
    // body params from CreateOrderData's typed properties; 201 response from OrderData
    return OrderData::from(Order::create($data->toArray()));
}
```

A Data class can also be named as `resource:` on `#[Response]`, `#[Callback]`
and `#[Webhook]`; it documents the same schema as the return type does.

## Overriding with attributes

Attributes always win over inference. Mix and match as needed:

```php
use Tsitsishvili\Documentator\Attributes\{Summary, Description, Group, BodyParam, HeaderParam, CookieParam, Response, ResponseHeader, RequestMediaType, OperationId, Server, Authenticated};

#[Group('Orders')]
#[OperationId('createOrder')]
#[Server('https://tenant.example.com', description: 'Tenant API')]
#[Summary('Create an order')]
#[Description('Creates an order for the authenticated customer.')]
#[Authenticated]
#[HeaderParam('X-Tenant', required: true)]
#[CookieParam('preview_token')]
#[RequestMediaType('application/vnd.api+json')]
#[BodyParam('coupon', 'string', required: false, description: 'Optional promo code')]
#[Response(201, resource: OrderResource::class, description: 'Order created')]
#[ResponseHeader(201, 'X-Request-Id')]
#[Response(202, description: 'Queued', type: 'array{id: int, status?: string}')]
#[Response(422, description: 'Validation failed', type: 'array{message: string, errors: array<string, list<string>>}')]
public function store(StoreOrderRequest $request): OrderResource
{
    // ...
}
```

Available attributes: `Summary`, `Description`, `OperationId`, `Group`,
`Authenticated`, `Hidden`, `Deprecated`, `BodyParam`, `QueryParam`,
`HeaderParam`, `CookieParam`, `PathParam`, `RequestMediaType`, `Server`,
`TagDescription`, `Response`, `ResponseHeader`, `Callback`, `Webhook`,
`SchemaName`.
`Group`, `Authenticated`, `Hidden` and `Deprecated` may also be placed on the
controller class to set a default for all its methods (`#[Deprecated]` also
honours PHP 8.4's native `#[\Deprecated]`). A single resource is documented
inside its `$wrap` key (`{ data: {...} }` by default, bare after
`JsonResource::withoutWrapping()`), as Laravel sends it. `#[Response(resource: X, paginated: true)]` (or
`collection: true`) wraps a resource in the paginator / `{ data: [...] }`
envelope; add `paginationLinks: false` for a custom collection that drops
Laravel's `links` blocks. `#[Response(type: 'array{id: int}')]` and parameter
`type` values support a practical PHPDoc subset: scalars, `?T` / `T|null`,
`list<T>`, `T[]`, `array<string, T>`, and array shapes like
`array{id: int, name?: string}`.

For a sequential response, set `stream: true`. The response schema becomes the
schema of each streamed item through OpenAPI 3.2 `itemSchema`; the default media
type is `application/x-ndjson`, and it can be overridden explicitly:

```php
#[Response(
    200,
    type: 'array{id: int, message: string}',
    mediaType: 'text/event-stream',
    stream: true,
)]
```

For versioned APIs, keep the group name stable and put the version on the group:

```php
#[Group('Products', version: 'v2')]
final class ProductController
{
    // ...
}
```

Documentator emits the version as `x-documentator-group-version`, shows it as a
group badge in the built-in UI, and prefixes generated operation IDs with it to
avoid collisions between versions.

Put `#[UsesModel(Order::class)]` on a Resource to tell the extractor which
Eloquent model it wraps (otherwise the model is resolved by naming convention,
configurable via `models_namespace`), so field types come from the model's casts.
Cast types follow what Laravel serializes: a `decimal:2` cast is a string, an
int-backed enum cast an integer. A cast does not say whether a column can be
null; declare that with a `@property string|null $notes` tag on the model, or
with `/** @var string|null */` above the field in the Resource.
Use `#[SchemaName('PublicOrder')]` on a Resource or ResourceCollection when you
want a stable `components.schemas` name instead of the class basename.

### Inline parameter PHPDoc

When a controller validates inline, attach a small docblock to a validation item
or request accessor to refine the inferred parameter:

```php
$request->validate([
    /**
     * Literal API key. The escaped dot stays part of the field name.
     *
     * @var uuid
     * @example 9f40d932-c4c0-4a36-9fb5-10d18c2a1f61
     * @default 9f40d932-c4c0-4a36-9fb5-10d18c2a1f61
     */
    'user\.uuid' => ['required', Rule::exists('users', 'uuid')],

    /** @ignoreParam */
    'internal_only' => ['string'],
]);

/**
 * @query
 * @var int
 * @default 25
 */
$request->input('per_page');
```

Validation keys split on unescaped dots (`items.*.id`) and preserve escaped
dots (`user\.uuid`) as literal property names.

## Authentication

Auth schemes are declared in `config('documentator.security')` as OpenAPI
`securitySchemes`. Endpoints behind `auth` middleware are marked authenticated
automatically — and `auth:<guard>` picks the scheme whose key matches the guard
name, falling back to `default`; use `#[Authenticated('scheme-key')]` to be
explicit or pick a non-default scheme. Token-ability middleware
(`abilities:` / `ability:` / `scopes:` / `scope:`) is surfaced as the operation's
required scopes. Custom middleware aliases can be mapped with
`documentator.auth_middleware`, for example `internal.auth` → `internal`.
The UI renders the matching authorize / token input.

To require auth across the whole API instead of marking each endpoint, set
`documentator.authenticate` to `true` (or a scheme name) — it emits a top-level
`security` requirement applied to every operation. Endpoints that aren't
authenticated opt out automatically and stay public.

## Trying requests

The built-in explorer opens on an **Overview** page with the API's description,
servers, authentication schemes, endpoint groups and webhook events; `#overview`
or the sidebar entry brings it back. The topbar toggle switches the theme between
**Auto**, **Light** and **Dark**, and the choice is remembered in the browser.

The built-in explorer can call your API live, including documented headers and
cookies. It remembers the auth token and selected server across endpoints,
deep-links each endpoint (`#get-api-orders`) for sharing and reload — the
**Link** button copies that deep link — renders Markdown in descriptions, shows
documented response headers, and shows a copyable request snippet in **cURL, PHP
(Laravel `Http`), JavaScript (`fetch`), TypeScript, Python (`requests`), Go,
Ruby, Java, C# and HTTPie** — cURL, PHP, JS and TypeScript as tabs with the rest
under an **Other** dropdown, and the chosen language is remembered too. The
TypeScript snippet generates typed `Request` / `Response` interfaces and an
`async` `fetch` wrapper (with `Date` hydration).

The request panel is resizable on desktop and becomes an off-canvas drawer on
smaller screens. Use **Clear** to reset path, query and body inputs without
forgetting the selected server or auth token. JSON responses render as a
collapsible tree with **Expand all** / **Collapse all**, while **Copy** still
copies the full formatted response body. Shortcuts: `/` focuses search,
`Cmd/Ctrl+Enter` sends, `Esc` closes panels.
Cross-origin "try it" calls require the API to allow CORS from the docs origin.

### Event-driven APIs

Use `#[Callback]` when an operation causes the API provider to call a URL
derived from that operation's request or response. The expression follows
OpenAPI runtime-expression syntax:

```php
#[Callback(
    name: 'deliveryStatus',
    expression: '{$request.body#/callback_url}',
    type: 'array{order_id: int, status: string}',
    responseStatus: 204,
)]
public function store(StoreOrderRequest $request): OrderResource
{
    // ...
}
```

Describe the payload with a `type:` string, or with `resource:` naming an API
Resource or a `spatie/laravel-data` class. The same goes for `#[Webhook]`.

Use `#[Webhook]` for provider-initiated requests independent of one API call.
The attributed operation acts as the discovery anchor; the webhook is emitted
under the document's top-level `webhooks` map:

```php
#[Webhook(
    name: 'order.created',
    type: 'array{order_id: int, total: number}',
    responseStatus: 202,
)]
```

The built-in explorer lists webhooks under **Webhook events**, at the end of the
sidebar and on the Overview page, marked with a grey **HOOK** pill in the sidebar
and on their own page. Search matches a webhook's name and summary, and the
sidebar group is hidden while a method filter is active. Each webhook has a deep
link (`#webhook-order-created` for `order.created`). Its page shows the payload
and the expected response; there is no **Try it**, and the right-hand panel
(behind the **Example** button on narrow screens) holds a read-only example
payload with a **Copy** button when the event has a payload. A webhook with no
request body shows "No payload".

Callbacks have no sidebar entry. They appear in a **Callbacks** block on the page
of the operation that declares them.

## Organizing larger APIs

For applications with multiple route surfaces, configure sections:

```php
'routes' => [
    'match' => ['api/*', 'app/*'],
],

'grouping' => [
    'sections' => [
        'api' => 'API',
        'app' => 'App',
    ],
],
```

Documentator redirects `/docs` to the first section and serves split specs at
`/docs/api/openapi.json`, `/docs/app/openapi.json`, and so on. Cached generation
also writes section files next to the full cached spec.

A webhook belongs to the section of the endpoint that declares it. One declared
in more than one section, or on an endpoint outside every section, appears in
every section. Callbacks stay with their operation.

Within a section, groups can come from controllers, path segments, or explicit
`#[Group]` attributes:

```php
'grouping' => [
    'source' => 'auto', // auto, controller, path
    'path_depth' => 1,
    'ignore_path_prefixes' => ['api'],
    'ignore_path_parameters' => true,
],
```

Route-wide placeholders such as `{pathlang}` or `{tenant}` can be described once
and reused everywhere:

```php
'global_path_parameters' => [
    'pathlang' => [
        'description' => 'Language code used by localized routes.',
        'schema' => ['type' => 'string', 'enum' => ['ka', 'en']],
        'example' => 'ka',
        'grouping' => false,
    ],
],
```

Those parameters are marked in the OpenAPI document with
`x-documentator-global`, and the metadata is also emitted at
`x-documentator-global-path-parameters`.

## Production

The docs are disabled by default. Set `DOCUMENTATOR_ENABLED=true` and add auth
via `route.middleware` for private APIs before exposing them. To restrict *who*
may view the docs, register an authorization gate from a service provider's
`boot()` — it runs after the route middleware, so the authenticated user is
available:

```php
use Tsitsishvili\Documentator\Documentator;

Documentator::auth(fn ($request) => $request->user()?->is_admin);
```

Returning `false` aborts with a 403. Building the document scans routes per
request, so pre-build it:

```bash
php artisan documentator:generate                  # warm the cache (set DOCUMENTATOR_CACHE=true)
php artisan documentator:export openapi.json        # write the OpenAPI spec for CI / tooling
php artisan documentator:export openapi.json --openapi=3.1 # compatibility projection
php artisan documentator:postman collection.json    # export a Postman v2.1 collection
php artisan documentator:typescript api-client.ts   # dependency-free typed fetch client
```

OpenAPI 3.2 remains the default. A 3.1 export fails when it finds `QUERY` or
streaming `itemSchema` constructs. Add `--omit-unsupported` only when knowingly
producing a reduced compatibility document; Documentator never maps `QUERY` to
`POST`.

### Keeping docs honest in CI

`documentator:check` audits the generated docs — it flags endpoints whose action
cannot be introspected and endpoints with no documented success schema, and can
detect drift from a committed spec, listing the specific path / operation /
response changes. It also prints a documentation health summary (operation
count, tags, secured operations, missing/generic summaries and generic success
responses):

```bash
php artisan documentator:check                         # report issues (exit 0)
php artisan documentator:check --strict                # fail the build if any issue is found
php artisan documentator:check --json                  # machine-readable CI/dashboard payload
php artisan documentator:check --suggest-hidden        # suggest internal/debug routes to hide
php artisan documentator:check --against=openapi.json  # fail if the spec has drifted; re-export and commit
php artisan documentator:check --against=openapi.json --fail-on=breaking # allow additive drift
php artisan documentator:check --openapi=3.1           # audit downstream compatibility
php artisan documentator:explain GET /api/orders       # show where every inferred fact came from
```

### Verifying real responses in feature tests

Static inference and drift checks verify the generated document; a feature test
can also prove that a real Laravel response satisfies it:

```php
$response = $this->getJson('/api/orders/42');

$response
    ->assertMatchesDocumentation()
    ->assertOk();
```

`assertMatchesDocumentation()` uses the original test request to find the
documented operation, then checks its status, response media type, and body
schema. Validation follows local `$ref`s and supports the object, array, scalar,
format, enum, bound, and `oneOf` / `anyOf` / `allOf` schemas Documentator emits.
Failures identify the mismatched field:

```text
Response contract validation failed for GET /api/orders/42:
 - body.data.total: expected integer, got string
```

When constructing a `TestResponse` manually, pass the request identity
explicitly:

```php
$response->assertMatchesDocumentation('GET', '/api/orders/42');
```

This assertion verifies responses only; keep Laravel validation and endpoint
tests responsible for request behavior. It never calls endpoints on its own, so
generation cannot trigger writes or external side effects.

To publish a real response as a named documentation example, record the response
from an existing feature test:

```php
$this->getJson('/api/orders/42')
    ->recordAsDocumentationExample('order found', 'A representative order.')
    ->assertOk();
```

The response is validated before it is persisted. JSON fields such as
`password`, `token`, `secret`, and `api_key` are recursively redacted according
to `examples.redact`, and the resulting named examples are merged into the
generated OpenAPI document. No endpoint is ever called automatically.

## Configuration

Key options in `config/documentator.php`:

- `enabled` — docs access; disabled by default, set `true`/`DOCUMENTATOR_ENABLED=true` to expose. Restrict *who* may view with `Documentator::auth()`.
- `routes.match` / `routes.exclude` / `routes.exclude_middleware` — which routes are documented.
- `route.prefix` / `route.middleware` / `route.domain` — where the UI is served. Lock it down for private APIs.
- `title` / `version` / `description` / `servers` — OpenAPI `info` and server list.
- `openapi.version` — native `3.2` (default) or a `3.1` compatibility projection.
- `security` — auth schemes.
- `auth_middleware` — middleware aliases/patterns that imply auth schemes.
- `authenticate` — require a scheme API-wide (`true` = the `default` scheme, or a scheme name); `false` = per-endpoint.
- `error_responses` — infer conventional 401/403/404/422/429 responses from the endpoint shape (default `true`).
- `infer_status_codes` — pick the success status from the verb (POST → 201, DELETE → 204) instead of always 200 (default `true`).
- `generate_examples` — seed an example for every body/parameter that lacks one (default `true`).
- `examples.path` / `examples.redact` — recorded feature-test example storage and recursive secret-key redaction.
- `models_namespace` — where Resources' wrapped models live (for cast-based typing).
- `grouping.*` — controller/path grouping and split section specs such as `/docs/api/openapi.json`.
- `global_path_parameters` — reusable metadata for placeholders shared across many routes.
- `ui.driver` — `documentator` (built-in explorer, default) or `scalar`.
- `ui.auth_storage` — where the explorer keeps auth tokens: `memory` (default), `session`, or `local`.
- `ui.theme` — the built-in explorer's default theme: `auto` (default, follows the OS), `light`, or `dark`. Set with `DOCUMENTATOR_THEME`. A config file published before this option existed needs the `theme` key (and `brand`, for branding) added to its `ui` array.
- `ui.brand.*` — built-in explorer branding, all unset by default: `logo` and `logo_dark` (URL or root-relative path; the logo replaces the `{ }` mark in the topbar, and `logo_dark` is an optional dark-theme variant used only alongside `logo`), `favicon` (also a URL or root-relative path), `accent` (hex colour for buttons, selection and focus; invalid values are ignored) and `accent_2` (second gradient stop, used with `accent`; dropped when no button text would be readable along the whole gradient). An accent close to black fades into the dark theme and one close to white or very pale fades into the light theme; a mid-tone colour works in both.
- `ui.assets` — Scalar bundle URL when `ui.driver = scalar` (pinned; self-host for SRI/CSP).
- `cache` — pre-generated spec file.
- `extensions.strategies` / `extensions.openapi_transformers` — register custom extraction strategies (resolved from the container, inserted just before attribute overrides) and transformers that receive the generated spec array and may return a modified one. See [CONTRIBUTING.md](CONTRIBUTING.md).
- `extensions.validation_rule_transformers` — register classes implementing `Tsitsishvili\Documentator\Contracts\ValidationRuleTransformer` to map project-specific Laravel validation rules to OpenAPI schemas.

## AI agents

Documentator ships guidance so AI coding agents in **your** app write endpoints
that document themselves — typed FormRequests, Resource return types, docblocks —
and reach for its attributes only to fill gaps.

**Laravel Boost** (recommended) discovers it automatically. In an app that uses
Boost, running `php artisan boost:install` loads Documentator's always-on
guideline (`resources/boost/guidelines/core.blade.php`) into your `CLAUDE.md` /
`AGENTS.md`, and offers to install the on-demand `documentator-api-docs` skill
(`resources/boost/skills/documentator-api-docs/SKILL.md`). No extra step.

To keep the guidance current as the package is upgraded, run
`php artisan boost:update`, or add it to your app's Composer scripts so it
refreshes on every dependency update:

```json
{
    "scripts": {
        "post-update-cmd": [
            "@php artisan boost:update --ansi"
        ]
    }
}
```

**Without Boost**, publish tool-specific guidance into the native locations for
Claude Code, Cursor, Gemini CLI, Codex, and other agents:

```bash
php artisan vendor:publish --tag=documentator-ai
```

This writes:

- `.claude/skills/documentator-api-docs/SKILL.md` — the complete inspect,
  implement, diagnose, and verify workflow for Claude Code / Agent Skills.
- `.cursor/rules/documentator.mdc` — a concise Cursor rule scoped to API code.
- `GEMINI.md` — a context-gathering workflow for Gemini CLI.
- `AGENTS.md` — an implementation and verification workflow for Codex and other
  `AGENTS.md` agents.
- `.ai/guidelines/documentator.md` — portable guidance for any other agent.

All variants preserve the same critical behavior: inference before attributes,
method-aware input placement (including body-bearing HTTP `QUERY`), provenance
with `documentator:explain`, and accurate `documentator:check` expectations.

`vendor:publish` never overwrites an existing file, so a `GEMINI.md` or
`AGENTS.md` you already maintain is left untouched (pass `--force` to replace it,
or copy the snippet in by hand).

## Development

```bash
composer install
composer test          # Pest + Orchestra Testbench
composer lint          # Laravel Pint
npm run test:browser   # Playwright checks for the built-in UI
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow, coding
standards, and pull-request checklist. For a file-by-file orientation, use the
[codebase map](docs/codebase-map.md); for built-in explorer work, use the
[UI code map](docs/built-in-ui-code-map.md).
