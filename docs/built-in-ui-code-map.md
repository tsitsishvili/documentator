# Built-in UI Code Map

This document maps the built-in Documentator explorer code by responsibility.
Use it when you need to answer: "where does this happen?" or "which file should I edit?"

## Big Picture

The built-in explorer is a no-build-step browser UI served from `resources/ui`.
Laravel serves the files directly through the package asset route.

Request flow:

1. `resources/views/docs.blade.php` renders the HTML shell, the `window.__DOCUMENTATOR__` config and any brand CSS.
2. `resources/ui/theme.js`, a classic script loaded before the stylesheet, sets `<html data-theme>` before first paint.
3. `resources/ui/app.js` loads the UI modules.
4. `resources/ui/core.js` fetches the OpenAPI document, builds endpoint state, renders the explorer, and handles the
   live request console.
5. `resources/ui/overview.js` renders the Overview page shown when no endpoint is selected.
6. `resources/ui/webhooks.js` builds the webhook entries and renders the webhook page, its example payload panel and
   the Callbacks block of an operation page.
7. `resources/ui/snippets.js` renders and updates code snippets for cURL, PHP, JS, TypeScript, Python, Go, Ruby, Java,
   C#, and HTTPie.
8. `resources/ui/app.css` styles the entire explorer.

## Files

| File                                        | Purpose                                                                                                                                 |
|---------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| `resources/views/docs.blade.php`            | Laravel Blade shell for the built-in UI. Defines config and brand CSS; loads `theme.js`, `app.css`, `app.js`.                           |
| `resources/ui/app.js`                       | Tiny entrypoint. Imports `core.js`, `snippets.js`, `overview.js` and `webhooks.js`, then starts the app.                                |
| `resources/ui/core.js`                      | Main explorer application: OpenAPI loading, state, navigation, docs rendering, auth modal, request form, live send, response rendering. |
| `resources/ui/snippets.js`                  | Request snippet UI and language-specific code generation.                                                                               |
| `resources/ui/overview.js`                  | Overview page: title, version, description, servers, authentication schemes, group cards and webhook links.                             |
| `resources/ui/webhooks.js`                  | Webhook entries, webhook page, example payload panel and the Callbacks block of an operation page.                                      |
| `resources/ui/theme.js`                     | Resolves Auto/Light/Dark before first paint and exposes `window.DocumentatorTheme`.                                                     |
| `resources/ui/app.css`                      | All built-in explorer styles, including the dark and light theme tokens.                                                                |
| `src/Http/Controllers/AssetController.php`  | Whitelists and serves UI assets.                                                                                                        |
| `src/Support/Brand.php`                     | Turns `ui.brand` config into logo and favicon paths and accent CSS.                                                                     |
| `src/Support/Color.php`                     | Hex colour parsing, mixing and contrast maths used by `Brand`.                                                                          |
| `src/DocumentatorServiceProvider.php`       | Registers docs, OpenAPI, section, and asset routes.                                                                                     |
| `dev/preview.html`                          | Standalone preview harness for the built-in UI. Serve it over HTTP.                                                                     |
| `dev/sample-openapi.json`                   | Sample OpenAPI document used by `dev/preview.html`.                                                                                     |
| `tests/Feature/DocsUiTest.php`              | PHP route/asset/shell tests for the docs UI.                                                                                            |
| `tests/Browser/built-in-ui.visual.spec.mjs` | Playwright coverage for layout, virtualization, filters, and mobile behavior.                                                           |

## How To Open The Preview

From the package root:

```bash
php -S localhost:8123 -t .
```

Then open:

```text
http://localhost:8123/dev/preview.html
```

Opening `http://localhost:8123/` returns 404 because the package root does not have an `index.html`.

## Core Module Map

`resources/ui/core.js` is organized with section comments. Search for these headings:

| Section                 | What Happens There                                                                                                                      |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| `helpers`               | Escaping, fixed-template mounting, OpenAPI `$ref` resolving, schema type labels, markdown-ish text rendering, persisted UI state, URL/hash helpers. |
| `data`                  | Converts `spec.paths` into `state.operations` and `spec.webhooks` into `state.webhooks`, resolves sections, groups endpoints and webhook events, and prepares server URLs. |
| `security`              | Reads OpenAPI security schemes, stores auth tokens in memory by default (or configured session/local storage), builds auth headers/query params. |
| `shell`                 | Renders the topbar, sidebar, document and console panels, modals, the theme toggle, and wires global event handlers.                    |
| `authorize modal`       | Builds and controls the auth token modal.                                                                                               |
| `health modal`          | Computes and renders documentation quality metrics.                                                                                     |
| `navigation`            | Filters, groups, virtualizes, and renders the sidebar endpoint list.                                                                    |
| `documentation surface` | Switches between Overview, endpoint and webhook views; renders endpoint docs: path, summary, params, request body, responses, headers, examples. |
| `console`               | Builds the right-side request form, reads form values, handles repeatable fields/files/body JSON, and produces normalized request data. |
| `clipboard`             | Copy helper used by links, snippets, and responses.                                                                                     |
| `send`                  | Sends live requests with `fetch`, builds multipart/json bodies, applies same-origin cookie parameters, and renders response or error output. |
| `boot`                  | Fetches the OpenAPI JSON and starts rendering.                                                                                          |

## Common Change Finder

| If You Need To Change...              | Start Here                                                                                           |
|---------------------------------------|------------------------------------------------------------------------------------------------------|
| Initial app loading                   | `resources/ui/app.js`                                                                                |
| The Laravel docs shell HTML           | `resources/views/docs.blade.php`                                                                     |
| Which JS/CSS files Laravel can serve  | `src/Http/Controllers/AssetController.php` and `src/DocumentatorServiceProvider.php`                 |
| OpenAPI fetch or boot failure message | `resources/ui/core.js`, `boot` section                                                               |
| Endpoint list building                | `resources/ui/core.js`, `buildOperations`, `groupsFor`, `compareGroups`                              |
| Overview page                         | `resources/ui/overview.js`; `core.js`, `showOverview`, `setView`, `applyHash`                        |
| Webhook pages                         | `resources/ui/webhooks.js`, `entries`, `docHtml`; `core.js`, `renderWebhook`, `matchingWebhooks`     |
| Callbacks block                       | `resources/ui/webhooks.js`, `callbacksHtml`; `core.js`, `renderDoc`                                  |
| Example payload panel                 | `resources/ui/webhooks.js`, `panelHtml`; `core.js`, `renderWebhook`, `select`                        |
| Sidebar virtualization                | `resources/ui/core.js`, `navigation` section                                                         |
| Search/filter behavior                | `resources/ui/core.js`, `wireShell`, `renderNav`, `groupsFor`                                        |
| Topbar method counters                | `resources/ui/core.js`, `renderMethodStats` (lead and pills groups) and `wireShell`                  |
| Section dropdown behavior             | `resources/ui/core.js`, `sectionFilterHtml` and `wireShell`                                          |
| Endpoint docs page                    | `resources/ui/core.js`, `renderDoc`, `rowsFromSchema`, `schemaSection`                               |
| Parameter/schema table rows           | `resources/ui/core.js`, `rowsFromSchema`                                                             |
| Response examples, stream items, headers | `resources/ui/core.js`, `responseMedia`, `responseSchema`, `responseExample`, `responseHeadersHtml` |
| Request console fields                | `resources/ui/core.js`, `renderConsole`, `parameterFieldControl`, `bodyFieldControl`                 |
| Global path parameter behavior        | `resources/ui/core.js`, `globalPathParameter`, `globalPathInputValue`, `globalPathFieldControl`      |
| Reading request form data             | `resources/ui/core.js`, `readForm`, `readBody`, `coerce`                                             |
| Sending live API requests             | `resources/ui/core.js`, `send`                                                                       |
| Response tree rendering               | `resources/ui/core.js`, `jsonNode`, `jsonTree`, `renderResponse`                                     |
| Request panel resizing                | `resources/ui/core.js`, `wireConsoleResize`                                                          |
| Auth modal and tokens                 | `resources/ui/core.js`, `authModalHtml`, `authToken`, `saveAuth`, `applyAuthHeader`                  |
| Documentation health modal            | `resources/ui/core.js`, `healthMetrics`, `openHealth`                                                |
| Snippet language tabs/dropdown        | `resources/ui/snippets.js`, `html`, `wire`, `onLangClick`, `onOtherChange`                           |
| Adding a snippet language             | `resources/ui/snippets.js`, add `buildX`, then update `GENERATORS`, `PRIMARY_LANGS` or `OTHER_LANGS` |
| TypeScript type generation            | `resources/ui/snippets.js`, `TypeScript types` section and `buildTypeScript`                         |
| Snippet syntax highlighting           | `resources/ui/snippets.js`, `highlightCode`                                                          |
| UI colors, spacing, responsive layout | `resources/ui/app.css`                                                                               |
| Theme switching                       | `resources/ui/theme.js`; `core.js`, `updateThemeButton`; `DocsController::theme`                     |
| Brand colours and logo                | `src/Support/Brand.php`, `docs.blade.php`; `core.js`, `renderShell`                                  |
| Browser UI regression tests           | `tests/Browser/built-in-ui.visual.spec.mjs`                                                          |
| Laravel docs asset tests              | `tests/Feature/DocsUiTest.php`                                                                       |

## State Shape

The main UI state lives in `resources/ui/core.js` near the top:

```js
state = {
    spec,
    operations,
    webhooks,
    servers,
    sections,
    sectionLinks,
    sectionFilter,
    methodFilter,
    collapsedGroups,
    currentId,
    view,
    slugToId,
    navRows,
}
```

`webhooks` holds one entry per webhook and method, built from `spec.webhooks` by `entries` in `webhooks.js`:
`{ kind: 'webhook', id, name, method, path, op, section, tag, tagVersion, slug }`. It is kept apart from `operations`,
so the topbar counts and the health report cover endpoints only. A webhook with an empty `section` shows in every
section.

Important state transitions:

| Transition                                    | Function                        |
|-----------------------------------------------|---------------------------------|
| OpenAPI JSON becomes endpoint entries         | `buildOperations`               |
| OpenAPI JSON becomes webhook entries          | `buildOperations`, `entries`    |
| URL hash selects endpoint or Overview         | `applyHash`                     |
| Sidebar click selects endpoint                | `select`                        |
| Overview replaces the endpoint view           | `showOverview`                  |
| Search/method/section changes rebuild sidebar | `renderNav`                     |
| Endpoint selection refreshes docs and console | `renderDoc` and `renderConsole` |
| Webhook selection shows page and example      | `select`, `renderWebhook`       |
| Console form changes refresh snippets         | `snippets.update()`             |
| Send button reads form and calls API          | `readForm` then `send`          |

## Snippet Module Map

`resources/ui/snippets.js` is intentionally separate because code generation is dense.

| Area                                         | What It Does                                                                            |
|----------------------------------------------|-----------------------------------------------------------------------------------------|
| Formatting helpers                           | Shared string escaping, indentation, PHP/Python literals, Java text blocks.             |
| `buildCurl`, `buildLaravel`, `buildJs`, etc. | One generator per language. Each receives the normalized request object from `core.js`. |
| `TypeScript types`                           | Converts OpenAPI schemas into TypeScript declarations, stream types, and response date hydration code. |
| `GENERATORS`                                 | Registry mapping language keys to labels and builder functions.                         |
| `PRIMARY_LANGS` and `OTHER_LANGS`            | Controls which languages are tabs and which live in the dropdown.                       |
| `html`                                       | Returns the snippet toolbar and code block markup.                                      |
| `wire`                                       | Attaches snippet tab/dropdown/copy events.                                              |
| `updateSnippet`                              | Rebuilds highlighted snippet code from the current request form.                        |

## Styling Map

All styles are in `resources/ui/app.css`.

Useful search terms:

| Search For                             | Area                                     |
|----------------------------------------|------------------------------------------|
| `.topbar`                              | Header, brand, method counters, actions. |
| `[data-theme="light"]`                 | Light theme tokens and overrides.        |
| `.overview`, `.nav-overview`           | Overview page and its sidebar entry.     |
| `.overview-hook`                       | Webhook links on the Overview page.      |
| `.callback`                            | Callbacks block on an operation page.    |
| `data-mode="example"`                  | Webhook example payload panel.           |
| `.layout`                              | Main page grid.                          |
| `.sidebar`, `.nav`                     | Sidebar and endpoint navigation.         |
| `.doc`, `.endpoint`                    | Main documentation surface.              |
| `.console`                             | Right-side request console.              |
| `.modal`, `.authmodal`, `.healthmodal` | Auth and health dialogs.                 |
| `.snippet`                             | Request snippets.                        |
| `.response`                            | Live response panel.                     |
| `@media`                               | Responsive behavior.                     |

## Tests To Run

When changing the built-in UI:

```bash
ls resources/ui/*.js | xargs -n1 node --check
./vendor/bin/pest tests/Feature/DocsUiTest.php
npm run test:browser
```

Run the broader suite before a release or when PHP extraction/OpenAPI behavior changes:

```bash
composer test
```

## Notes For Future Edits

- Keep `app.js` tiny. It should only load modules and start the app.
- Keep language generators in `snippets.js`, not `core.js`.
- Keep `theme.js` a classic script loaded before the stylesheet, so the theme is set before first paint.
- Keep Laravel asset serving explicit. Add new UI files to both the route regex and `AssetController` whitelist.
- The UI has no bundler. Browser imports must work as plain files served from `/docs/assets/...`.
- All spec-derived strings rendered as HTML should pass through `esc`, `inline`, or `block`.
- If a change affects layout, update or add Playwright coverage in `tests/Browser/built-in-ui.visual.spec.mjs`.
