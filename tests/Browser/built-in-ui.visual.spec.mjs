import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const appUrl = 'http://documentator.test/docs';
const UI_FILES = {
  'app.css': 'text/css',
  'app.js': 'text/javascript',
  'core.js': 'text/javascript',
  'overview.js': 'text/javascript',
  'snippets.js': 'text/javascript',
  'theme.js': 'text/javascript',
  'webhooks.js': 'text/javascript',
};

// The existing tests were written against the dark theme.
test.use({ colorScheme: 'dark' });

function spec(count = 650) {
  const methods = ['get', 'post', 'put', 'patch', 'delete'];
  const groups = ['Zulu', 'Alpha', 'Reports', 'Billing', 'Group 10', 'Group 2', 'Users', 'Admin'];
  const paths = {};

  for (let i = 1; i <= count; i += 1) {
    const method = methods[i % methods.length];
    const group = groups[(Math.ceil(i / 25) - 1) % groups.length];
    paths[`/api/items/${i}`] = {
      [method]: {
        operationId: `items${i}`,
        tags: [group],
        summary: `Endpoint ${i}`,
        description: 'Generated endpoint for visual sidebar coverage.',
        responses: {
          200: {
            description: 'Successful response',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    id: { type: 'integer' },
                    name: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    };
  }

  return {
    openapi: '3.2.0',
    info: { title: 'Visual API', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    paths,
  };
}

function multipartSpec() {
  return {
    openapi: '3.2.0',
    info: { title: 'Upload API', version: '1.0.0' },
    servers: [{ url: 'http://documentator.test' }],
    paths: {
      '/api/uploads': {
        post: {
          operationId: 'uploadAvatar',
          tags: ['Uploads'],
          summary: 'Upload avatar',
          requestBody: {
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  properties: {
                    avatar: { type: 'string', format: 'binary' },
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          sku: { type: 'string' },
                          qty: { type: 'integer' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: { 200: { description: 'OK' } },
        },
      },
    },
  };
}

function cookieSpec() {
  return {
    openapi: '3.2.0',
    info: { title: 'Cookie API', version: '1.0.0' },
    servers: [{ url: 'http://documentator.test' }],
    paths: {
      '/api/cookie': {
        get: {
          operationId: 'cookieCheck',
          tags: ['Auth'],
          summary: 'Cookie check',
          parameters: [
            { name: 'session_id', in: 'cookie', schema: { type: 'string' } },
          ],
          responses: { 200: { description: 'OK' } },
        },
      },
    },
  };
}

function hostileResponseSpec() {
  return {
    openapi: '3.2.0',
    info: { title: 'Unsafe API', version: '1.0.0' },
    servers: [{ url: 'http://documentator.test' }],
    paths: {
      '/api/unsafe': {
        get: {
          operationId: 'unsafeResponse',
          tags: ['Security'],
          summary: 'Unsafe response',
          responses: { 200: { description: 'OK' } },
        },
      },
    },
  };
}

function querySpec() {
  return {
    openapi: '3.2.0',
    info: { title: 'Query API', version: '1.0.0' },
    servers: [{ url: 'http://documentator.test' }],
    paths: {
      '/api/search': {
        query: {
          operationId: 'searchItems',
          tags: ['Search'],
          summary: 'Search items',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['term'],
                  properties: { term: { type: 'string' } },
                },
              },
            },
          },
          responses: { 200: { description: 'OK' } },
        },
      },
    },
  };
}

function nullableEnumSpec() {
  const state = { type: ['string', 'null'], enum: ['draft', 'live', null] };

  return {
    openapi: '3.2.0',
    info: { title: 'Ticket API', version: '1.0.0' },
    servers: [{ url: 'http://documentator.test' }],
    paths: {
      '/api/tickets': {
        post: {
          operationId: 'storeTicket',
          tags: ['Tickets'],
          summary: 'Store ticket',
          parameters: [
            { name: 'level', in: 'query', schema: { type: ['integer', 'null'], enum: [1, 2, null] } },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['state'], properties: { state } },
              },
            },
          },
          responses: {
            201: {
              description: 'Created',
              content: {
                'application/json': {
                  schema: { type: 'object', required: ['state'], properties: { state } },
                },
              },
            },
          },
        },
      },
    },
  };
}

async function mount(page, openapi = spec(), options = {}) {
  const {
    url = appUrl,
    hash = '',
    themeDefault = 'auto',
    headHtml = '',
    config = {},
    beforeGoto,
    ready = true,
  } = options;

  await page.route('http://documentator.test/docs/openapi.json', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(openapi),
  }));
  for (const [name, contentType] of Object.entries(UI_FILES)) {
    const body = await readFile(resolve(root, 'resources/ui', name), 'utf8');
    await page.route(`**/docs/assets/${name}*`, route => route.fulfill({ contentType, body }));
  }
  await page.route(url, route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html>
      <html lang="en" data-theme-default="${themeDefault}">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <script src="/docs/assets/theme.js"></script>
        <link rel="stylesheet" href="/docs/assets/app.css">
        ${headHtml}
      </head>
      <body>
        <div id="app" data-state="booting">
          <div class="boot"><div class="boot__mark">{ }</div><p class="boot__msg">Loading API spec...</p></div>
        </div>
        <script>
          window.__DOCUMENTATOR__ = {
            specUrl: '/docs/openapi.json',
            title: 'Visual API',
            authStorage: 'memory',
            ...${JSON.stringify(config)}
          };
        </script>
        <script type="module" src="/docs/assets/app.js"></script>
      </body>
      </html>`,
  }));

  await beforeGoto?.();
  await page.goto(url + hash);
  if (ready) await expect(page.locator('#app[data-state="ready"]')).toBeVisible();
}

test('theme follows the OS until the reader picks one', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await mount(page, spec(12));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('configured default and stored choice beat the OS; a bad stored value is ignored', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await mount(page, spec(12), { themeDefault: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.evaluate(() => localStorage.setItem('documentator:theme', 'light'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.evaluate(() => localStorage.setItem('documentator:theme', 'purple'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => window.DocumentatorTheme.preference())).toBe('dark');
});

test('desktop sidebar stays virtualized with hundreds of endpoints', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await mount(page);

  await expect(page.locator('.topbar__brand')).toContainText('Visual API');
  await expect(page.locator('.topbar__meta')).toContainText('650 endpoints');

  await expect.poll(() => page.locator('.nav-item').count()).toBeGreaterThan(20);
  const mountedItems = await page.locator('.nav-item').count();
  expect(mountedItems).toBeLessThan(80);
  const firstGroup = await page.locator('#nav').evaluate(nav =>
    nav.querySelector('[data-group-toggle] .nav-group__label span:nth-child(2)')?.textContent,
  );
  expect(firstGroup).toBe('Admin');

  const firstPath = await page.locator('.nav-item__path').first().textContent();
  await page.locator('#nav').evaluate(el => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
  await expect.poll(() => page.locator('.nav-item__path').last().textContent()).not.toBe(firstPath);
  expect(await page.locator('.nav-item').count()).toBeLessThan(80);

  const box = await page.locator('#app').boundingBox();
  expect(box.width).toBe(1440);
  expect(box.height).toBe(960);
  expect((await page.locator('#app').screenshot()).length).toBeGreaterThan(30000);
});

test('method filter and collapsed sidebar groups persist across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await mount(page);

  await page.locator('[data-method-filter="post"]').click();
  await page.locator('[data-group-toggle]').first().click();
  const collapsedKey = await page.locator('[data-group-toggle]').first().getAttribute('data-group-toggle');

  await page.reload();
  await expect(page.locator('#app[data-state="ready"]')).toBeVisible();
  await expect(page.locator('[data-method-filter="post"]')).toHaveClass(/is-active/);
  await expect(page.locator(`[data-group-toggle="${collapsedKey}"]`)).toHaveAttribute('aria-expanded', 'false');
});

test('mobile layout exposes the sidebar without overlapping the document', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page);

  await page.locator('#menuBtn').click();
  await expect(page.locator('#sidebar[data-open]')).toBeVisible();

  const sidebar = await page.locator('#sidebar').boundingBox();
  const doc = await page.locator('#doc').boundingBox();
  expect(sidebar.width).toBeGreaterThan(250);
  expect(doc.width).toBeGreaterThan(0);
  expect((await page.locator('#app').screenshot()).length).toBeGreaterThan(20000);
});

test('multipart snippets use Laravel-compatible bracket field names for nested values', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await mount(page, multipartSpec());
  await page.locator('.nav-item').first().click();

  await expect(page.locator('#snippetCode')).toContainText('items[0][sku]=string');
  await expect(page.locator('#snippetCode')).toContainText('items[0][qty]=0');
});

test('cookie parameters are applied through browser cookies on same-origin requests', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  let cookieHeader = '';

  await page.route('http://documentator.test/api/cookie', route => {
    cookieHeader = route.request().headers().cookie || '';
    return route.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });

  await mount(page, cookieSpec());
  await page.locator('.nav-item').first().click();
  await page.locator('[data-kind="cookie"][data-name="session_id"]').fill('abc123');
  await page.locator('#send').click();

  await expect.poll(() => cookieHeader).toContain('session_id=abc123');
});

test('QUERY operations render, generate valid snippets, and send request content', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  let request = null;

  await page.route('http://documentator.test/api/search', route => {
    request = route.request();
    return route.fulfill({ contentType: 'application/json', body: '{"items":[]}' });
  });

  await mount(page, querySpec());
  await page.locator('.nav-item').first().click();

  await expect(page.locator('.request-line .method')).toHaveText('query');
  await expect(page.locator('#snippetCode')).toContainText('curl -X QUERY');
  await page.locator('[data-lang="php"]').click();
  await expect(page.locator('#snippetCode')).toContainText("send('QUERY'");
  await page.locator('#snippetOther').selectOption('python');
  await expect(page.locator('#snippetCode')).toContainText('requests.request("QUERY",');
  await page.locator('#snippetOther').selectOption('ruby');
  await expect(page.locator('#snippetCode')).toContainText('Net::HTTPGenericRequest.new("QUERY"');
  await page.locator('#snippetOther').selectOption('csharp');
  await expect(page.locator('#snippetCode')).toContainText('new HttpMethod("QUERY")');

  await page.locator('[data-kind="body-field"][data-name="term"]').fill('laravel');
  await page.locator('#send').click();

  await expect.poll(() => request?.method()).toBe('QUERY');
  expect(request.postDataJSON()).toEqual({ term: 'laravel' });
});

test('a nullable enum lists its values once and leaves null to the nullable tag', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  let request = null;

  await page.route('http://documentator.test/api/tickets*', route => {
    request = route.request();
    return route.fulfill({ status: 201, contentType: 'application/json', body: '{"state":null}' });
  });

  await mount(page, nullableEnumSpec());
  await page.locator('.nav-item').first().click();

  // One chip per real value: the query parameter, the body field, then the response field.
  await expect(page.locator('.row__enum code')).toHaveText(['1', '2', 'draft', 'live', 'draft', 'live']);
  await expect(page.locator('.row__type').filter({ hasText: 'nullable' })).toHaveCount(3);

  const select = page.locator('[data-kind="body-field"][data-name="state"]');
  await expect(select.locator('option')).toHaveText(['—', 'draft', 'live']);
  await expect(select).toHaveValue('draft');

  await page.locator('[data-lang="typescript"]').click();
  await expect(page.locator('#snippetCode')).toContainText('state: "draft" | "live" | null;');
  await expect(page.locator('#snippetCode')).not.toContainText('null | null');

  await page.locator('#send').click();
  await expect.poll(() => request?.postDataJSON()).toEqual({ state: 'draft' });
});

test('live response rendering keeps arbitrary API content inert', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  const hostileBody = '<img src=x onerror="window.__bodyXss=1"><script>window.__scriptXss=1</script>';
  const hostileHeader = '<img src=x onerror="window.__headerXss=1">';

  await page.route('http://documentator.test/api/unsafe', route => route.fulfill({
    status: 418,
    contentType: 'text/plain',
    headers: { 'X-Evil': hostileHeader },
    body: hostileBody,
  }));

  await mount(page, hostileResponseSpec());
  await page.locator('.nav-item').first().click();
  await page.locator('#send').click();

  await expect(page.locator('.response__code')).toContainText('418');
  await expect(page.locator('.response__body')).toContainText(hostileBody);
  await expect(page.locator('.hrow__val').filter({ hasText: hostileHeader })).toHaveCount(1);
  await expect(page.locator('.response img, .response script')).toHaveCount(0);
  expect(await page.evaluate(() => Boolean(window.__bodyXss || window.__scriptXss || window.__headerXss))).toBe(false);
});

test('light and dark themes paint different surfaces', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await mount(page, spec(12));
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect.poll(bg).toBe('rgb(246, 247, 249)');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(bg).toBe('rgb(17, 20, 27)');
});

test('an accent override recolours actions but not meaning', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await mount(page, spec(12), {
    headHtml: '<style>:root,:root[data-theme]{--accent:#e11d48;--accent-2:#e11d48;--on-accent:#ffffff}</style>',
  });
  await page.locator('.nav-item').first().click();
  const style = (selector, prop, pseudo) => page.evaluate(
    ([s, p, ps]) => getComputedStyle(document.querySelector(s), ps || null)[p], [selector, prop, pseudo]);

  expect(await style('#send', 'backgroundImage')).toContain('rgb(225, 29, 72)');
  expect(await style('#send', 'color')).toBe('rgb(255, 255, 255)');
  expect(await style('.nav-item[aria-current="true"]', 'backgroundImage', '::before')).toContain('rgb(225, 29, 72)');
  expect(await style('.nav-item .method.m-post', 'color')).toBe('rgb(77, 141, 255)');
  expect(await style('.row__type b', 'color')).toBe('rgb(106, 163, 255)');
});

test('theme toggle cycles, survives reload, and carries across section paths', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await mount(page, spec(12));
  const btn = page.locator('#themeBtn');
  await expect(btn).toHaveAttribute('aria-label', 'Theme: Auto');

  await btn.click();
  await expect(btn).toHaveAttribute('aria-label', 'Theme: Light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // A live OS change must not override the reader's pick. The emulation is
  // already dark, so go through light to make the change to dark a real one.
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => {
    window.__osWentDark = false;
    window.matchMedia('(prefers-color-scheme: light)')
      .addEventListener('change', e => { window.__osWentDark = !e.matches; });
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => page.evaluate(() => window.__osWentDark)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.reload();
  await expect(page.locator('#themeBtn')).toHaveAttribute('aria-label', 'Theme: Light');

  await mount(page, spec(12), { url: 'http://documentator.test/docs/api' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.locator('#themeBtn').click();
  await expect(page.locator('#themeBtn')).toHaveAttribute('aria-label', 'Theme: Dark');
  await page.locator('#themeBtn').click();
  await expect(page.locator('#themeBtn')).toHaveAttribute('aria-label', 'Theme: Auto');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('theme still works when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    const fail = () => { throw new Error('blocked'); };
    Storage.prototype.getItem = fail;
    Storage.prototype.setItem = fail;
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await mount(page, spec(12));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.locator('#themeBtn').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('a shell without the theme script loads dark with no toggle', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.emulateMedia({ colorScheme: 'light' });
  await mount(page, spec(12), {
    beforeGoto: () => page.route('**/docs/assets/theme.js*', route => route.fulfill({ status: 404, body: '' })),
  });

  await expect(page.locator('#themeBtn')).toHaveCount(0);
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(17, 20, 27)');
  expect(errors).toEqual([]);
});

test('a configured logo replaces the mark and follows the theme', async ({ page }) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"/>';
  await page.route('**/brand/*.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await page.emulateMedia({ colorScheme: 'light' });
  await mount(page, spec(12), { config: { logo: '/brand/light.svg', logoDark: '/brand/dark.svg' } });

  const visible = page.locator('.topbar__logo:visible');
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('src', '/brand/light.svg');
  await expect(page.locator('.topbar__brand b')).toHaveCount(0);
  await expect(page.locator('.topbar__brand')).toContainText('Visual API');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('.topbar__logo:visible')).toHaveAttribute('src', '/brand/dark.svg');
});

test('without a logo the brace mark stays', async ({ page }) => {
  await mount(page, spec(12));
  await expect(page.locator('.topbar__brand b')).toHaveText('{ }');
  await expect(page.locator('.topbar__logo')).toHaveCount(0);
});

const op = (tag, summary) => ({ tags: [tag], summary, responses: { 200: { description: 'OK' } } });

function overviewSpec() {
  return {
    openapi: '3.2.0',
    info: {
      title: 'Visual API', version: '1.0.0',
      description: 'Storefront **API**.\n\n<img src=x onerror="window.__xss=1">',
    },
    servers: [{ url: 'https://api.example.test', description: 'Production <b>live</b>' }],
    tags: [{ name: 'Orders', description: 'Checkout <i>and</i> orders.' }, { name: 'Users' }],
    components: { securitySchemes: { default: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/api/orders': { get: op('Orders', 'List orders'), post: op('Orders', 'Create order') },
      '/api/orders/{order}': { put: op('Orders', 'Replace order'), patch: op('Orders', 'Update order'), delete: op('Orders', 'Delete order') },
      '/api/users': { get: op('Users', 'List users') },
    },
  };
}

test('overview is the landing page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, overviewSpec());

  await expect(page.locator('.overview__title')).toHaveText('Visual API');
  await expect(page.locator('.overview__version')).toContainText('1.0.0');
  await expect(page.locator('.overview__desc strong')).toHaveText('API');
  await expect(page.locator('.overview__server')).toContainText('https://api.example.test');
  await expect(page.locator('.overview__scheme')).toHaveCount(1);
  await expect(page.locator('.overview__scheme')).toContainText('Authorization header');
  await expect(page.locator('.overview-card')).toHaveCount(2);
  await expect(page.locator('.overview-card').first()).toContainText('Orders');
  await expect(page.locator('.overview-card').first().locator('.overview-card__count')).toHaveText('5 endpoints');

  await expect(page.locator('.nav-overview')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#console')).toBeHidden();
  await expect(page.locator('#topbarTry')).toBeHidden();
  await expect(page.locator('.layout')).toHaveAttribute('data-view', 'overview');
});

test('overview treats spec text as text', async ({ page }) => {
  await mount(page, overviewSpec());
  await expect(page.locator('.overview img, .overview b, .overview i')).toHaveCount(0);
  await expect(page.locator('.overview__server')).toContainText('<b>live</b>');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('an overview card shows the description of its own group version', async ({ page }) => {
  const versioned = (version, summary) => ({ ...op('Products', summary), 'x-documentator-group-version': version });
  await mount(page, {
    openapi: '3.2.0',
    info: { title: 'Visual API', version: '1.0.0' },
    tags: [
      { name: 'Products', description: 'Legacy catalogue.', 'x-documentator-version': 'v1' },
      { name: 'Products', description: 'New catalogue.', 'x-documentator-version': 'v2' },
      { name: 'Products', 'x-documentator-version': 'v3' },
    ],
    paths: {
      '/api/v1/products': { get: versioned('v1', 'List products') },
      '/api/v2/products': { get: versioned('v2', 'List products') },
      '/api/v3/products': { get: versioned('v3', 'List products') },
    },
  });

  const card = version => page.locator('.overview-card').filter({
    has: page.locator('.overview-card__version', { hasText: version }),
  });

  await expect(card('v1').locator('.overview-card__desc')).toHaveText('Legacy catalogue.');
  await expect(card('v2').locator('.overview-card__desc')).toHaveText('New catalogue.');
  await expect(card('v3')).toHaveCount(1);
  await expect(card('v3').locator('.overview-card__desc')).toHaveCount(0);
});

test('overview cards open endpoints and the sidebar entry comes back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, overviewSpec());

  await page.locator('.overview-card', { hasText: 'Users' }).click();
  await expect(page.locator('.endpoint__summary')).toHaveText('List users');
  await expect(page.locator('#console')).toBeVisible();
  await expect(page.locator('.layout')).toHaveAttribute('data-view', 'endpoint');

  await page.goBack();
  await expect(page.locator('.overview__title')).toBeVisible();
  await expect(page.locator('.nav-overview')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.nav-item[aria-current]')).toHaveCount(0);

  await page.locator('.overview-card', { hasText: 'Users' }).click();
  await expect(page.locator('.nav-item[aria-current]')).toHaveCount(1);

  await page.locator('.nav-overview').click();
  await expect(page.locator('.nav-item[aria-current]')).toHaveCount(0);
  await expect(page.locator('.overview__title')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#overview');

  await page.locator('#overviewAuth').click();
  await expect(page.locator('#authModal')).toBeVisible();
});

test('overview ignores the method filter and hides while searching', async ({ page }) => {
  await mount(page, overviewSpec());
  await page.locator('[data-method-filter="delete"]').click();
  await expect(page.locator('.overview-card')).toHaveCount(2);

  await page.locator('#search').fill('users');
  await expect(page.locator('.nav-overview')).toHaveCount(0);
});

test('an unknown hash and a sparse spec both land on overview', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await mount(page, { openapi: '3.2.0', info: { title: 'Bare API' }, paths: {} }, { hash: '#nope' });

  await expect(page.locator('.overview__title')).toHaveText('Bare API');
  await expect(page.locator('.overview__desc, .overview__auth, .overview__groups, .overview__version')).toHaveCount(0);
  await expect(page.locator('.overview__server')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('overview fills a narrow window without overflowing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, overviewSpec());

  const doc = await page.locator('#doc').boundingBox();
  expect(doc.width).toBe(390);
  expect(await page.locator('#doc').evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('switching section on the overview stays there', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const openapi = overviewSpec();
  openapi.paths['/api/users'].get['x-documentator-section'] = 'Admin';
  for (const path of ['/api/orders', '/api/orders/{order}']) {
    for (const operation of Object.values(openapi.paths[path])) operation['x-documentator-section'] = 'Shop';
  }
  await mount(page, openapi);
  await expect(page.locator('.overview-card__name')).toHaveText(['Orders']);

  await page.locator('#sectionFilter').selectOption('Admin');
  await expect(page.locator('.overview-card__name')).toHaveText(['Users']);
  await expect(page.locator('.layout')).toHaveAttribute('data-view', 'overview');
});

test('overview says where an apiKey is sent', async ({ page }) => {
  const openapi = overviewSpec();
  openapi.components.securitySchemes = { tenant: { type: 'apiKey', in: 'header', name: 'X-Tenant' } };
  await mount(page, openapi);

  await expect(page.locator('.overview__scheme')).toContainText('X-Tenant');
  await expect(page.locator('.overview__scheme')).not.toContainText('Authorization header');
});

for (const hash of ['#constructor', '#__proto__']) {
  test(`an unknown hash named like an object member (${hash}) lands on overview`, async ({ page }) => {
    await mount(page, overviewSpec(), { hash });

    await expect(page.locator('.overview__title')).toBeVisible();
    await expect(page.locator('.layout')).toHaveAttribute('data-view', 'overview');
  });
}

test('overview Authorize button hovers in the accent colour', async ({ page }) => {
  await mount(page, overviewSpec());
  const accent = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.color = 'var(--accent-fg)';
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });

  const button = page.locator('#overviewAuth');
  await button.hover();
  await expect(button).toHaveCSS('border-top-color', accent);
  await expect(button).toHaveCSS('color', accent);
});

const topbarProblems = page => page.evaluate(() => {
  const problems = [];
  // A control wraps when any single text node inside it spans more than one line.
  const wraps = el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const tops = new Set([...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top)));
      if (tops.size > 1) return true;
    }
    return false;
  };
  const shown = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  document.querySelectorAll('.topbar__actions > *, .topbar__brand, .topbar__version').forEach(el => {
    if (shown(el) && wraps(el)) problems.push('wraps: ' + (el.id || el.className));
  });

  const meta = document.querySelector('.topbar__meta');
  if (meta && shown(meta)) {
    // The lead group (count and active filter) is never clipped.
    meta.querySelectorAll('.topbar__lead > *').forEach(el => {
      if (!shown(el)) return;
      const r = el.getBoundingClientRect();
      const box = meta.getBoundingClientRect();
      if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.right > window.innerWidth + 0.5) {
        problems.push('lead clipped: ' + el.textContent);
      }
    });
    // The other pills are either wholly inside their row or wholly out of it.
    const row = meta.querySelector('.topbar__pills');
    const title = document.querySelector('.topbar__title');
    if (row && shown(row)) {
      const box = row.getBoundingClientRect();
      row.querySelectorAll('.topbar__method').forEach(pill => {
        const r = pill.getBoundingClientRect();
        if (r.top >= box.bottom || r.bottom <= box.top) return;
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5) {
          problems.push('clipped: ' + pill.textContent);
        } else if (title.scrollWidth > title.clientWidth && !pill.matches(':focus-visible')) {
          problems.push('title truncated while a pill shows: ' + pill.textContent);
        }
      });
    }
  }

  const actions = document.querySelector('.topbar__actions').getBoundingClientRect();
  if (actions.right > window.innerWidth + 0.5) problems.push('actions overflow the viewport');

  const brand = document.querySelector('.topbar__brand');
  if (shown(brand)) {
    const box = brand.getBoundingClientRect();
    const mark = [...brand.querySelectorAll('b, .topbar__logo')].find(shown);
    const r = mark.getBoundingClientRect();
    if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.right > window.innerWidth + 0.5) problems.push('mark clipped');
  }

  return problems;
});

// Whether a pill (or the count) lies fully inside the part of the row that can show it.
const insideRow = locator => locator.evaluate(el => {
  const box = (el.closest('.topbar__pills') || el.closest('.topbar__meta')).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5
    && r.right <= window.innerWidth + 0.5;
});

const longTitleSpec = () => {
  const wide = overviewSpec();
  wide.info.title = 'Acme Storefront Platform API';
  return wide;
};

for (const width of [390, 700, 821, 1024, 1180, 1211, 1280, 1440]) {
  test(`topbar holds one line at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await mount(page, longTitleSpec());
    expect(await topbarProblems(page)).toEqual([]);
    if (width === 1440) {
      const pills = page.locator('.topbar__method');
      await expect(pills).toHaveCount(5);
      for (const pill of await pills.all()) expect(await insideRow(pill)).toBe(true);
    }

    if (width > 820) {
      await page.locator('.nav-item').first().click();
    } else {
      // The sidebar is off-canvas here, so open the endpoint from its hash.
      await page.goto('about:blank');
      await mount(page, longTitleSpec(), { hash: '#get-api-orders' });
      await expect(page.locator('#topbarTry')).toBeVisible();
    }
    expect(await topbarProblems(page)).toEqual([]);
  });
}

test('the active method filter stays reachable on a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 860 });
  await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'delete'));
  await mount(page, overviewSpec());

  const active = page.locator('.topbar__method.is-active');
  await expect(active).toBeVisible();
  await expect(page.locator('.topbar__method:visible')).toHaveCount(1);
  await active.click();
  await expect(page.locator('.topbar__method.is-active')).toHaveCount(0);
});

for (const width of [320, 375, 390, 821]) {
  test(`an active method filter fits the topbar at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'delete'));
    await mount(page, longTitleSpec(), { hash: '#get-api-orders' });

    const meta = await page.locator('.topbar__meta').boundingBox();
    const pill = await page.locator('.topbar__method.is-active').boundingBox();
    expect(pill.x + pill.width).toBeLessThanOrEqual(meta.x + meta.width + 0.5);
    expect(pill.y + pill.height).toBeLessThanOrEqual(meta.y + meta.height + 0.5);
    const actions = await page.locator('.topbar__actions').boundingBox();
    expect(actions.x + actions.width).toBeLessThanOrEqual(width + 0.5);
  });
}

test('a long title is ellipsized and a short one leaves no gap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const short = overviewSpec();
  short.info.title = 'API';
  await mount(page, short);
  expect((await page.locator('.topbar__brand').boundingBox()).width).toBeLessThan(100);

  await page.goto('about:blank');
  await mount(page, longTitleSpec(), { hash: '#get-api-orders' });
  const title = page.locator('.topbar__title');
  await expect(title).toHaveCSS('text-overflow', 'ellipsis');
  expect(await title.evaluate(el => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
});

test('Authorize shows only its lock at phone widths', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, overviewSpec());

  const button = page.locator('#authBtn');
  await expect(button.locator('.topbar__auth-icon')).toBeVisible();
  await expect(button.locator('.topbar__auth-label')).toBeHidden();
  expect(await button.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await expect(button).toHaveAccessibleName(/Authorize/);

  await button.click();
  await page.locator('#authModal [data-auth-scheme]').fill('token');
  await page.locator('#authModal .btn-primary').click();
  await expect(button).toHaveAccessibleName('Authorized');
  await expect(button.locator('.topbar__auth-label')).toBeHidden();

  await page.setViewportSize({ width: 1440, height: 860 });
  await expect(button.locator('.topbar__auth-label')).toHaveText('Authorized');
  await expect(button.locator('.topbar__auth-label')).toBeVisible();
});

test('theme toggle is a touch target at phone widths', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, overviewSpec());

  const box = await page.locator('#themeBtn').boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(38);
  expect(box.height).toBeGreaterThanOrEqual(38);
});

for (const [width, cap] of [[1440, 180], [390, 96]]) {
  test(`a wide logo is capped at ${cap}px on a ${width}px window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.route('**/brand/wide.svg', route => route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="40"><rect width="400" height="40" fill="#888"/></svg>',
    }));
    await mount(page, longTitleSpec(), { config: { logo: '/brand/wide.svg' }, hash: '#get-api-orders' });

    const logo = page.locator('.topbar__logo:visible');
    await expect(logo).toHaveCount(1);
    await expect.poll(() => logo.evaluate(el => el.naturalWidth)).toBe(400);
    expect((await logo.boundingBox()).width).toBeLessThanOrEqual(cap);
    await expect(logo).toHaveCSS('object-fit', 'contain');
    const actions = await page.locator('.topbar__actions').boundingBox();
    expect(actions.x + actions.width).toBeLessThanOrEqual(width + 0.5);
  });
}

for (const [state, hash] of [['overview', ''], ['an endpoint', '#get-api-orders']]) {
  test(`every method filter is reachable by keyboard when pills are dropped (${state})`, async ({ page }) => {
    await page.setViewportSize({ width: 821, height: 860 });
    const openapi = longTitleSpec();
    for (const method of ['query', 'head', 'options']) openapi.paths['/api/users'][method] = op('Users', `${method} users`);
    await mount(page, openapi, { hash });

    const pills = page.locator('.topbar__method');
    const count = page.locator('.topbar__lead > span:first-child');
    const positions = () => pills.evaluateAll(all => all.map(el => [el.offsetLeft, el.offsetTop]));

    const total = await pills.count();
    let dropped = 0;
    for (let i = 0; i < total; i += 1) if (!await insideRow(pills.nth(i))) dropped += 1;
    expect(dropped).toBeGreaterThan(0);
    const before = await positions();

    for (let i = 0; i < total; i += 1) {
      const pill = pills.nth(i);
      for (let presses = 0; presses < 5 && !await pill.evaluate(el => el === document.activeElement); presses += 1) {
        await page.keyboard.press('Tab');
      }
      await expect(pill).toBeFocused();
      expect(await insideRow(pill), `pill ${i} is visible`).toBe(true);
      expect(await insideRow(count), `count is visible on pill ${i}`).toBe(true);
      expect(await page.locator('.topbar__meta').evaluate(el => [el.scrollLeft, el.scrollTop])).toEqual([0, 0]);
      expect(await topbarProblems(page)).toEqual([]);
    }

    await page.keyboard.press('Tab');
    expect(await topbarProblems(page)).toEqual([]);
    expect(await positions()).toEqual(before);

    await page.keyboard.press('Shift+Tab');
    await expect(pills.nth(total - 1)).toBeFocused();
    // By method, because activating a pill moves it to the front of the row.
    const method = await pills.nth(total - 1).getAttribute('data-method-filter');
    const last = page.locator(`[data-method-filter="${method}"]`);
    await page.keyboard.press('Enter');
    await expect(last).toHaveClass(/is-active/);
  });
}

for (const width of [700, 821, 1024]) {
  test(`the active filter stays visible on a large API at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'delete'));
    // A long title and an Authorize button, so the row is as squeezed as it gets.
    const large = spec(1200);
    large.info.title = 'Acme Storefront Platform API';
    large.components = { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } };

    for (const hash of ['', '#get-api-items-5']) {
      await page.goto('about:blank');
      await mount(page, large, { hash });
      if (hash) await expect(page.locator('.layout')).toHaveAttribute('data-view', 'endpoint');

      const active = page.locator('.topbar__method.is-active');
      await expect(active).toBeVisible();
      expect(await insideRow(active)).toBe(true);
      expect(await topbarProblems(page)).toEqual([]);
      const mark = await page.locator('.topbar__brand b').boundingBox();
      const brand = await page.locator('.topbar__brand').boundingBox();
      expect(mark.x).toBeGreaterThanOrEqual(0);
      expect(mark.x + mark.width).toBeLessThanOrEqual(Math.min(width, brand.x + brand.width) + 0.5);
    }
  });
}

test('keyboard focus does not displace the active filter', async ({ page }) => {
  await page.setViewportSize({ width: 821, height: 860 });
  await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'delete'));
  const openapi = longTitleSpec();
  for (const method of ['query', 'head', 'options']) openapi.paths['/api/users'][method] = op('Users', `${method} users`);
  await mount(page, openapi, { hash: '#get-api-orders' });

  const other = page.locator('[data-method-filter="options"]');
  expect(await insideRow(other)).toBe(false);
  for (let presses = 0; presses < 12 && !await other.evaluate(el => el === document.activeElement); presses += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(other).toBeFocused();
  expect(await insideRow(other)).toBe(true);
  expect(await insideRow(page.locator('.topbar__method.is-active'))).toBe(true);
  expect(await insideRow(page.locator('.topbar__lead > span:first-child'))).toBe(true);
});

for (const [width, filter] of [[390, null], [390, 'delete'], [320, null]]) {
  test(`a wide logo is not clipped at ${width}px${filter ? ' with a filter' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    if (filter) await page.addInitScript(method => localStorage.setItem('documentator:/docs:method', method), filter);
    await page.route('**/brand/wide.svg', route => route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="40"><rect width="400" height="40" fill="#888"/></svg>',
    }));
    await mount(page, longTitleSpec(), { config: { logo: '/brand/wide.svg' }, hash: '#get-api-orders' });

    const logo = page.locator('.topbar__logo:visible');
    await expect.poll(() => logo.evaluate(el => el.naturalWidth)).toBe(400);
    const image = await logo.boundingBox();
    const brand = await page.locator('.topbar__brand').boundingBox();
    expect(image.x + image.width).toBeLessThanOrEqual(brand.x + brand.width + 0.5);
    expect(image.width).toBeGreaterThanOrEqual(24);
    expect(await topbarProblems(page)).toEqual([]);
  });
}

test('the widest filter label keeps the actions on a 375px screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'options'));
  const openapi = longTitleSpec();
  for (let i = 0; i < 200; i += 1) openapi.paths[`/api/extra/${i}`] = { options: op('Users', `Extra ${i}`) };
  await mount(page, openapi, { hash: '#get-api-orders' });

  await expect(page.locator('.topbar__method.is-active')).toHaveText('OPTIONS 200');
  expect(await insideRow(page.locator('.topbar__method.is-active'))).toBe(true);
  expect(await topbarProblems(page)).toEqual([]);
});

// Contrast as painted: translucent colours are composited over what lies beneath.
const hoverContrast = locator => locator.evaluate(async el => {
  await Promise.all(el.getAnimations().map(animation => animation.finished));
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const paint = colours => {
    for (const colour of ['#fff', ...colours]) {
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
    }
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = rgb => rgb
    .map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };

  const beneath = [];
  for (let node = el.parentElement; node; node = node.parentElement) {
    beneath.unshift(getComputedStyle(node).backgroundColor);
  }
  const style = getComputedStyle(el);
  const fill = [...beneath, style.backgroundColor];

  return {
    hovered: el.matches(':hover'),
    label: ratio(paint([...fill, style.color]), paint(fill)),
    border: ratio(paint([...fill, style.borderTopColor]), paint(beneath)),
  };
});

// The exact output of Brand::fromConfig(['accent' => '#e11d48'])->css().
const roseBrandCss = ':root,:root[data-theme]{--accent:#e11d48;--accent-2:#e11d48;--on-accent:#ffffff;'
  + '--accent-soft:color-mix(in srgb,var(--accent) 16%,transparent);'
  + '--accent-2-soft:color-mix(in srgb,var(--accent-2) 16%,transparent)}'
  + ':root:not([data-theme="light"]){--accent-fg:#e35b7b;--glow:225, 29, 72}'
  + ':root[data-theme="light"]{--accent-fg:#cd1d45}';

for (const [name, headHtml] of [['unbranded', ''], ['with a rose brand', `<style>${roseBrandCss}</style>`]]) {
  test(`light hover states keep their contrast ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.route('http://documentator.test/api/unsafe', route => route.fulfill({
      contentType: 'application/json',
      body: '{"data":{"id":1}}',
    }));
    await mount(page, hostileResponseSpec(), { headHtml });
    await page.locator('.nav-item').first().click();
    await page.locator('#send').click();

    for (const selector of ['.response__copy', '.snippet__copy', '.response__tree-action', '.clear-request']) {
      const control = page.locator(selector).first();
      await control.hover();
      const measured = await hoverContrast(control);

      expect(measured.hovered, `${selector} is hovered`).toBe(true);
      expect.soft(measured.label, `${selector} label`).toBeGreaterThanOrEqual(4.5);
      expect.soft(measured.border, `${selector} border`).toBeGreaterThanOrEqual(3);
    }
  });
}

for (const hash of ['#%', '#%E0%A4%A']) {
  test(`a malformed hash (${hash}) lands on overview`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await mount(page, overviewSpec(), { hash, ready: false });

    await expect(page.locator('#app')).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('.overview__title')).toHaveText('Visual API');
    expect(errors).toEqual([]);
  });
}

test('the overview entry stays when the spec has no endpoints', async ({ page }) => {
  await mount(page, { openapi: '3.2.0', info: { title: 'Bare API' }, paths: {} });

  await expect(page.locator('.nav__empty')).toBeVisible();
  await expect(page.locator('.nav-overview')).toBeVisible();
  await expect(page.locator('.nav-overview')).toHaveAttribute('aria-current', 'true');
});

test('the overview entry stays usable when a method filter empties the sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const openapi = overviewSpec();
  for (const path of ['/api/orders', '/api/orders/{order}']) {
    for (const operation of Object.values(openapi.paths[path])) operation['x-documentator-section'] = 'Shop';
  }
  openapi.paths['/api/users'].get['x-documentator-section'] = 'Admin';
  // HEAD exists only in the Admin section, so it empties the Shop sidebar.
  openapi.paths['/api/users'].head = { ...op('Users', 'Head users'), 'x-documentator-section': 'Admin' };
  await mount(page, openapi, { hash: '#get-api-orders' });

  await page.locator('[data-method-filter="head"]').click();
  await expect(page.locator('.nav__empty')).toContainText('No matching endpoints in Shop');
  const entry = page.locator('.nav-overview');
  await expect(entry).toBeVisible();
  await expect(entry).not.toHaveAttribute('aria-current', 'true');
  const [button, message] = [await entry.boundingBox(), await page.locator('.nav__empty').boundingBox()];
  expect(button.y + button.height).toBeLessThanOrEqual(message.y);

  await entry.click();
  await expect(page.locator('.overview__title')).toBeVisible();
  await expect(entry).toHaveAttribute('aria-current', 'true');
  await expect(entry).toBeFocused();

  await page.locator('#search').fill('nothing matches this');
  await expect(page.locator('.nav__empty')).toBeVisible();
  await expect(entry).toHaveCount(0);
});

test('opening an overview card focuses the endpoint heading', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, overviewSpec());

  await page.locator('.overview-card', { hasText: 'Users' }).focus();
  await page.keyboard.press('Enter');

  const heading = page.locator('h1.endpoint__summary');
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS('outline-style', 'none');

  const item = page.locator('.nav-item', { hasText: '/api/orders' }).first();
  await item.click();
  await expect(item).toBeFocused();
});

test('a module that fails to load is reported on the boot screen', async ({ page }) => {
  const errors = [];
  page.on('console', message => {
    // The browser logs the 404 itself; only what the page logs is counted.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text());
  });
  await mount(page, spec(12), {
    ready: false,
    beforeGoto: () => page.route('**/docs/assets/overview.js*', route => route.fulfill({ status: 404, body: '' })),
  });

  await expect(page.locator('.boot__msg')).toHaveText('The API explorer could not load. Try reloading the page.');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'error');
  expect(errors).toHaveLength(1);
});

test('clicking overview on overview adds no history entry', async ({ page }) => {
  await mount(page, overviewSpec());
  const length = () => page.evaluate(() => history.length);
  const before = await length();

  await page.locator('.nav-overview').click();

  expect(await length()).toBe(before);
});

for (const [stored, os] of [['dark', 'light'], ['light', 'dark']]) {
  test(`the canvas takes the stored ${stored} theme before the stylesheet arrives`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: os });
    await page.addInitScript(theme => localStorage.setItem('documentator:theme', theme), stored);
    const css = await readFile(resolve(root, 'resources/ui/app.css'), 'utf8');
    let early = null;

    await mount(page, spec(12), {
      beforeGoto: () => page.route('**/docs/assets/app.css*', async route => {
        await new Promise(done => setTimeout(done, 1500));
        early = await page.evaluate(() => ({
          styled: Boolean(document.querySelector('link[rel="stylesheet"]').sheet),
          scheme: getComputedStyle(document.documentElement).colorScheme,
        }));
        await route.fulfill({ contentType: 'text/css', body: css });
      }),
    });

    expect(early).toEqual({ styled: false, scheme: stored });

    // The toggle's next step keeps the canvas in step with the theme.
    await page.locator('#themeBtn').click();
    const applied = await page.locator('html').getAttribute('data-theme');
    expect(await page.evaluate(() => document.documentElement.style.colorScheme)).toBe(applied);
  });
}

function eventsSpec() {
  const base = overviewSpec();
  base.tags.push({ name: 'Webhooks', description: 'Subscription endpoints.' });
  base.components.schemas = {
    OrderEvent: {
      type: 'object', required: ['order_id'],
      properties: { order_id: { type: 'integer', example: 42 }, total: { type: 'number', example: 19.5 } },
    },
  };
  base.paths['/api/webhooks'] = {
    post: {
      ...op('Webhooks', 'Subscribe'),
      callbacks: {
        deliveryStatus: {
          '{$request.body#/callback_url}': {
            post: {
              summary: 'Delivery status callback',
              requestBody: { required: true, content: { 'application/json': { schema: {
                type: 'object', required: ['status'],
                properties: { event_id: { type: 'integer' }, status: { type: 'string' } },
              } } } },
              responses: { 204: { description: 'Status received' } },
            },
          },
        },
      },
    },
  };
  base.webhooks = {
    'order.created': { post: {
      operationId: 'webhookOrderCreated', summary: 'Order created', description: 'Fires after checkout.',
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderEvent' } } } },
      responses: { 202: { description: 'Event accepted' } },
    } },
    'order-created': { post: { summary: 'Legacy alias', responses: { 200: { description: 'Webhook accepted' } } } },
    '<b>refund</b>': { post: { summary: 'Refund issued', responses: { 200: { description: 'Webhook accepted' } } } },
  };
  return base;
}

test('webhook events get their own sidebar group, apart from a tag named Webhooks', async ({ page }) => {
  await mount(page, eventsSpec());
  const group = page.locator('[data-group-toggle="__webhooks"]');
  const hooks = page.locator('.nav-item .method.m-hook');

  await expect(group).toContainText('Webhook events');
  await expect(group.locator('.nav-group__count')).toHaveText('3');
  await expect(page.locator('[data-group-toggle]', { hasText: 'Webhooks' })).toHaveCount(1);
  await expect(hooks).toHaveCount(3);
  await expect(page.locator('.topbar__meta')).toContainText('7 endpoints');

  await group.click();
  await expect(hooks).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#app[data-state="ready"]')).toBeVisible();
  await expect(page.locator('[data-group-toggle="__webhooks"]')).toHaveAttribute('aria-expanded', 'false');
});

test('search finds a webhook and the method filter hides the group', async ({ page }) => {
  await mount(page, eventsSpec());
  await page.locator('#search').fill('refund');
  await expect(page.locator('.nav-item')).toHaveCount(1);
  await expect(page.locator('.nav-item .method')).toHaveText('hook');

  await page.locator('#search').fill('');
  await page.locator('[data-method-filter="post"]').click();
  await expect(page.locator('[data-group-toggle="__webhooks"]')).toHaveCount(0);
});

test('a webhook page documents the payload and expected response', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, eventsSpec(), { hash: '#webhook-order-created' });
  const doc = page.locator('article.endpoint--webhook');

  await expect(doc.locator('.request-line .method.m-hook')).toHaveText('hook');
  await expect(doc.locator('.request-line .path')).toHaveText('order.created');
  await expect(doc.locator('.endpoint__summary')).toHaveText('Order created');
  await expect(doc.locator('.endpoint__direction')).toHaveText('Sent by the API to your endpoint.');
  await expect(doc.locator('.endpoint__meta')).toContainText('Webhook');
  await expect(doc.locator('.endpoint__meta')).toContainText('POST');
  await expect(doc.locator('.endpoint__meta')).toContainText('webhookOrderCreated');
  await expect(doc.locator('.spec-section__title')).toHaveText(['Payload', 'Expected response']);
  await expect(doc.locator('.row__name').first()).toContainText('order_id');
  await expect(doc.locator('.status-pill')).toHaveText('202');
  await expect(doc.locator('.response-row__desc')).toHaveText('Event accepted');
  await expect(page.locator('#endpointLink')).toBeVisible();
  await expect(page.locator('#endpointTry')).toHaveCount(0);
});

test('the request panel turns into a read-only example for a webhook', async ({ page }) => {
  let sent = 0;
  page.on('request', r => { if (r.url().startsWith('https://api.example.test')) sent += 1; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, eventsSpec(), { hash: '#webhook-order-created' });

  await expect(page.locator('#console')).toHaveAttribute('data-mode', 'example');
  await expect(page.locator('#consoleTitle')).toHaveText('Example payload');
  await expect(page.locator('#webhookExample')).toContainText('"order_id": 42');
  await expect(page.locator('#webhookExample')).toContainText('"total": 19.5');
  await expect(page.locator('#webhookExampleCopy')).toBeVisible();
  await expect(page.locator('#send')).toBeHidden();
  await expect(page.locator('#consoleResize')).toHaveAttribute('aria-label', 'Resize example panel');
  await page.keyboard.press('Control+Enter');
  // A send marks the console busy at once, long before its request is counted.
  await expect(page.locator('#responseMount')).toBeEmpty();
  expect(await page.locator('#consoleHead').getAttribute('data-busy')).toBeNull();
  expect(sent).toBe(0);

  await page.locator('.nav-item', { hasText: 'List users' }).click();
  await expect(page.locator('#console')).toHaveAttribute('data-mode', 'request');
  await expect(page.locator('#consoleTitle')).toHaveText('Request');
  await expect(page.locator('#send')).toBeVisible();
  await expect(page.locator('#consoleResize')).toHaveAttribute('aria-label', 'Resize request panel');
});

test('webhook names are escaped, slugs stay unique, and a missing payload is stated', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, eventsSpec(), { hash: '#webhook-order-created-2' });

  await expect(page.locator('.endpoint__summary')).toHaveText('Legacy alias');
  await expect(page.locator('article.endpoint--webhook')).toContainText('No payload');
  await expect(page.locator('#console')).toContainText('No payload');
  await expect(page.locator('#webhookExample, #webhookExampleCopy')).toHaveCount(0);

  await page.locator('.nav-item', { hasText: 'Refund issued' }).click();
  await expect(page.locator('.request-line .path')).toHaveText('<b>refund</b>');
  await expect(page.locator('.request-line .path b, .nav-item__path b')).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('#webhook-b-refund-b');
  expect(errors).toEqual([]);
});

test('a webhook deep link opens even with a remembered method filter', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('documentator:/docs:method', 'get'));
  await mount(page, eventsSpec(), { hash: '#webhook-order-created' });

  await expect(page.locator('.endpoint__summary')).toHaveText('Order created');
  await expect(page.locator('[data-group-toggle="__webhooks"]')).toHaveCount(0);
});

test('the drawer button reads Example for a webhook on a narrow window', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 860 });
  await mount(page, eventsSpec(), { hash: '#webhook-order-created' });

  await expect(page.locator('#topbarTry')).toHaveText('Example');
  await page.locator('#topbarTry').click();
  await expect(page.locator('#console[data-open]')).toBeVisible();
  await page.locator('#consoleClose').click();

  await page.locator('.nav-item', { hasText: 'List users' }).click();
  await expect(page.locator('#topbarTry')).toHaveText('Try it');
});

test('webhooks follow the section filter, and unmarked ones show everywhere', async ({ page }) => {
  const sectioned = eventsSpec();
  sectioned.paths['/api/orders'].get['x-documentator-section'] = 'API';
  sectioned.paths['/api/users'].get['x-documentator-section'] = 'App';
  sectioned.webhooks['order.created'].post['x-documentator-section'] = 'App';
  await mount(page, sectioned);
  const hooks = page.locator('.nav-item .method.m-hook');

  await expect(hooks).toHaveCount(2);
  await page.locator('#sectionFilter').selectOption('App');
  await expect(hooks).toHaveCount(3);
});

test('saving auth or switching section leaves an open webhook as it is', async ({ page }) => {
  const sectioned = eventsSpec();
  sectioned.paths['/api/orders'].get['x-documentator-section'] = 'API';
  sectioned.paths['/api/users'].get['x-documentator-section'] = 'App';
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, sectioned, { hash: '#webhook-order-created' });

  await page.locator('#authBtn').click();
  await page.locator('[data-auth-scheme]').fill('example-token');
  await page.locator('#authSave').click();
  await expect(page.locator('#webhookExample')).toContainText('"order_id": 42');

  await page.locator('#sectionFilter').selectOption('App');
  await expect(page.locator('.endpoint__summary')).toHaveText('Order created');
});

test('the hook pill takes no HTTP method colour in either theme', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const withQuery = eventsSpec();
  withQuery.paths['/api/search'] = { query: op('Orders', 'Search') };
  await mount(page, withQuery);

  for (const theme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const pills = await page.locator('.nav-item .method').evaluateAll(nodes =>
      nodes.map(node => [node.textContent, getComputedStyle(node).color]));
    const hook = pills.find(([name]) => name === 'hook')[1];
    const methods = pills.filter(([name]) => name !== 'hook');

    expect(new Set(methods.map(([name]) => name))).toEqual(new Set(['get', 'post', 'query', 'put', 'patch', 'delete']));
    expect(methods.map(([, color]) => color)).not.toContain(hook);
  }
});

test('a reply that arrives on a webhook page is discarded', async ({ page }) => {
  let fail = false;
  await page.route('https://api.example.test/**', async route => {
    await new Promise(done => setTimeout(done, 800));
    return fail ? route.abort() : route.fulfill({
      contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true}',
    });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, eventsSpec());

  for (const failing of [false, true]) {
    fail = failing;
    await page.locator('.nav-item', { hasText: 'List users' }).click();
    await page.locator('#send').click();
    await expect(page.locator('#consoleHead[data-busy]')).toHaveCount(1);
    await page.locator('.nav-item', { hasText: 'Order created' }).click();

    // The busy state is dropped only once the reply has been dealt with.
    await expect(page.locator('#consoleHead[data-busy]')).toHaveCount(0);
    await expect(page.locator('#responseMount')).toBeEmpty();
  }
});

test('the example drawer focuses Copy, or its close button when there is no payload', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 860 });
  await mount(page, eventsSpec(), { hash: '#webhook-order-created' });
  const focused = () => page.evaluate(() => document.activeElement.id);

  await page.locator('#topbarTry').click();
  await expect.poll(focused).toBe('webhookExampleCopy');
  await page.locator('#consoleClose').click();

  await page.locator('.nav-item', { hasText: 'Legacy alias' }).click();
  await page.locator('#topbarTry').click();
  await expect.poll(focused).toBe('consoleClose');
});

test('the example panel prefers the media example and admits when there is nothing to show', async ({ page }) => {
  const events = eventsSpec();
  const hook = (summary, media) => ({ post: {
    summary, requestBody: { content: { 'application/json': media } }, responses: { 200: { description: 'OK' } },
  } });
  events.webhooks.exampled = hook('With example', {
    schema: { type: 'object', properties: { id: { type: 'integer' } } },
    example: { id: 7, note: 'from example' },
  });
  events.webhooks.bare = hook('Bare payload', {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, events, { hash: '#webhook-exampled' });

  await expect(page.locator('#webhookExample')).toContainText('"note": "from example"');

  await page.locator('.nav-item', { hasText: 'Bare payload' }).click();
  await expect(page.locator('#consoleForm')).toHaveText('No example');
  await expect(page.locator('#consoleForm p.row__desc')).toHaveCount(1);
  await expect(page.locator('#webhookExample, #webhookExampleCopy')).toHaveCount(0);
  await expect(page.locator('article.endpoint--webhook .spec-section').first()).toContainText('any');
});

test('an operation lists the callbacks it triggers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, eventsSpec(), { hash: '#post-api-webhooks' });
  const callback = page.locator('section.callbacks .callback');

  await expect(page.locator('section.callbacks .spec-section__title')).toHaveText('Callbacks');
  await expect(callback).toHaveCount(1);
  await expect(callback.locator('.callback__name')).toHaveText('deliveryStatus');
  await expect(callback.locator('.callback__expr')).toHaveText('{$request.body#/callback_url}');
  await expect(callback.locator('.method.m-post')).toHaveText('post');
  await expect(callback.locator('.callback__summary')).toHaveText('Delivery status callback');
  await expect(callback.locator('.row__name')).toHaveText([/event_id/, /status/]);
  await expect(callback.locator('.status-pill')).toHaveText('204');
  await expect(callback.locator('.response-row__desc')).toHaveText('Status received');

  await page.locator('.nav-item', { hasText: 'List users' }).click();
  await expect(page.locator('section.callbacks')).toHaveCount(0);

  await page.locator('#search').fill('deliveryStatus');
  await expect(page.locator('.nav-item')).toHaveCount(0);
});

test('each callback expression and method gets its own block, with spec text kept as text', async ({ page }) => {
  const events = eventsSpec();
  events.paths['/api/webhooks'].post.callbacks = {
    '<b>name</b>': {
      '{$request.query.<i>url</i>}': {
        post: { summary: '<i>summary</i>', description: '<img src=x> **bold**' },
        get: {},
      },
      '{$response.body#/url}': {
        put: { requestBody: { content: { 'text/plain': { schema: { type: 'string' } } } } },
      },
    },
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, events, { hash: '#post-api-webhooks' });
  const callback = page.locator('section.callbacks .callback');

  await expect(callback.locator('.method')).toHaveText(['get', 'post', 'put']);
  await expect(callback.locator('.callback__name').first()).toHaveText('<b>name</b>');
  await expect(callback.locator('.callback__expr').first()).toHaveText('{$request.query.<i>url</i>}');
  await expect(callback.nth(0)).toContainText('No payload');
  await expect(callback.nth(0).locator('.callback__summary, .callback__desc')).toHaveCount(0);
  await expect(callback.nth(1).locator('.callback__summary')).toHaveText('<i>summary</i>');
  await expect(callback.nth(1).locator('.callback__desc strong')).toHaveText('bold');
  await expect(callback.nth(2).locator('.callback__label')).toContainText('Payload');
  await expect(callback.nth(2)).toContainText('string');
  await expect(page.locator('section.callbacks').locator('b, i, img')).toHaveCount(0);
});

test('overview links to each webhook event', async ({ page }) => {
  await mount(page, eventsSpec());
  const links = page.locator('section.overview__webhooks a');

  await expect(links).toHaveCount(3);
  await expect(links.first()).toHaveAttribute('href', '#webhook-order-created');
  await expect(links.first()).toContainText('order.created');
  await expect(links.first()).toContainText('Order created');
  await expect(links.last()).toContainText('<b>refund</b>');
  await expect(page.locator('section.overview__webhooks b')).toHaveCount(0);
  await expect(page.locator('.overview__groups + .overview__webhooks')).toHaveCount(1);

  await links.first().click();
  await expect(page.locator('article.endpoint--webhook .endpoint__summary')).toHaveText('Order created');
  await expect(page.locator('.endpoint__summary')).toBeFocused();
  expect(new URL(page.url()).hash).toBe('#webhook-order-created');
});

test('overview has no webhook list when the spec has none', async ({ page }) => {
  await mount(page, overviewSpec());
  await expect(page.locator('section.overview__webhooks')).toHaveCount(0);
});

test('overview lists the webhooks of the current section and those without one', async ({ page }) => {
  const openapi = eventsSpec();
  openapi.paths['/api/orders'].get['x-documentator-section'] = 'API';
  openapi.paths['/api/users'].get['x-documentator-section'] = 'App';
  openapi.webhooks['order.created'].post['x-documentator-section'] = 'API';
  openapi.webhooks['order-created'].post['x-documentator-section'] = 'App';
  await mount(page, openapi);
  const names = page.locator('.overview__webhooks .overview-hook__name');

  await expect(names).toHaveText(['order.created', '<b>refund</b>']);
  await page.locator('#sectionFilter').selectOption('App');
  await expect(names).toHaveText(['order-created', '<b>refund</b>']);
});

test('a callback names a payload media type that is not JSON', async ({ page }) => {
  const events = eventsSpec();
  events.paths['/api/webhooks'].post.callbacks.plain = {
    '{$request.body#/plain_url}': {
      post: { requestBody: { content: { 'text/plain': { schema: { type: 'string' } } } } },
    },
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, events, { hash: '#post-api-webhooks' });
  const callback = page.locator('section.callbacks .callback');

  await expect(callback.filter({ hasText: 'plain_url' }).locator('.spec-section__media')).toHaveText('text/plain');
  await expect(callback.filter({ hasText: 'deliveryStatus' }).locator('.spec-section__media')).toHaveCount(0);
});

test('a callback payload is divided only from what follows it', async ({ page }) => {
  const events = eventsSpec();
  events.paths['/api/webhooks'].post.callbacks.bare = {
    '{$request.body#/bare_url}': {
      post: { requestBody: { content: { 'application/json': { schema: {
        type: 'object', properties: { id: { type: 'integer' } },
      } } } } },
    },
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, events, { hash: '#post-api-webhooks' });
  const payload = (name) => page.locator('section.callbacks .callback').filter({ hasText: name }).locator('.callback__payload');

  await expect(payload('bare_url')).toHaveCSS('border-bottom-width', '0px');
  await expect(payload('deliveryStatus')).toHaveCSS('border-bottom-width', '1px');
});

test('a long unbroken webhook name wraps inside the page heading', async ({ page }) => {
  const name = 'billing.subscription.invoice.payment_action_required.v2';
  const events = eventsSpec();
  events.webhooks[name] = { post: { responses: { 200: { description: 'OK' } } } };
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, events, { hash: '#webhook-billing-subscription-invoice-payment-action-required-v2' });
  const heading = page.locator('.endpoint__summary');
  await expect(heading).toHaveText(name);

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    expect(await heading.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test('a deep link to an operation without a section clears the section filter', async ({ page }) => {
  const openapi = overviewSpec();
  openapi.paths = {
    '/api/orders': { get: { ...op('Orders', 'List orders'), 'x-documentator-section': 'API' } },
    '/app/users': { get: { ...op('Users', 'List users'), 'x-documentator-section': 'App' } },
    '/internal/health': { get: op('Health', 'Health check') },
  };
  await mount(page, openapi, { hash: '#get-internal-health' });

  await expect(page.locator('.endpoint__summary')).toHaveText('Health check');
  await expect(page.locator('.nav-item', { hasText: 'Health check' })).toHaveCount(1);
});

test('only a deprecated webhook has the badge on its page', async ({ page }) => {
  const events = eventsSpec();
  events.webhooks['order-created'].post.deprecated = true;
  await page.setViewportSize({ width: 1440, height: 900 });
  await mount(page, events, { hash: '#webhook-order-created-2' });
  const badge = page.locator('article.endpoint--webhook .request-line .badge-deprecated');

  await expect(page.locator('.endpoint__summary')).toHaveText('Legacy alias');
  await expect(badge).toHaveText('Deprecated');

  await page.locator('.nav-item', { hasText: 'Order created' }).click();
  await expect(page.locator('.endpoint__summary')).toHaveText('Order created');
  await expect(page.locator('.badge-deprecated')).toHaveCount(0);
});
