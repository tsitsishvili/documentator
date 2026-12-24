/*
 * Documentator — webhook events (the sidebar entries, the webhook page and the example payload panel)
 * and the callbacks block of an operation page.
 * Every value read from the OpenAPI document goes through esc, inline or block.
 */
export function createWebhooks(deps) {
    'use strict';

    var esc = deps.esc;

    function isObject(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    }

    function entries(spec) {
        var webhooks = spec.webhooks;
        if (!isObject(webhooks)) return [];

        var list = [];
        var taken = {};

        function uniqueSlug(base) {
            var slug = base;
            for (var n = 2; taken[slug]; n++) slug = base + '-' + n;
            taken[slug] = true;

            return slug;
        }

        Object.keys(webhooks).forEach(function (name) {
            var item = webhooks[name];
            if (!isObject(item)) return;

            var base = 'webhook-' + (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'event');

            deps.METHODS.filter(function (method) { return isObject(item[method]); }).forEach(function (method, index) {
                list.push({
                    kind: 'webhook',
                    id: 'webhook ' + name + (index ? ' ' + method : ''),
                    name: name,
                    method: method,
                    path: name,
                    op: item[method],
                    section: item[method]['x-documentator-section'] || '',
                    tag: 'Webhook events',
                    tagVersion: '',
                    slug: uniqueSlug(base + (index ? '-' + method : '')),
                });
            });
        });

        return list;
    }

    /* The first media type of the request body, or null when the event carries none. */
    function payload(op) {
        var content = op.requestBody && op.requestBody.content;
        var mediaType = content ? Object.keys(content)[0] : undefined;
        if (!mediaType) return null;

        var media = content[mediaType] || {};

        return { mediaType: mediaType, media: media, schema: deps.resolveSchema(media.schema) };
    }

    function noPayload() {
        return '<p class="row__desc">No payload</p>';
    }

    function payloadSection(body) {
        if (!body) {
            return '<section class="spec-section"><h2 class="spec-section__title">Payload</h2>' + noPayload() + '</section>';
        }

        return deps.schemaSection('Payload', body.schema, otherMediaType(body));
    }

    function responseRows(responses) {
        return Object.keys(responses || {}).map(function (code) {
            var response = responses[code] || {};

            return '<div class="response-block"><div class="response-row">' +
                '<span class="status-pill" data-class="' + deps.statusClass(+code) + '">' + esc(code) + '</span>' +
                '<span class="response-row__desc">' + deps.inline(response.description || '') + '</span></div></div>';
        }).join('');
    }

    function responseSection(responses) {
        var rows = responseRows(responses);
        if (!rows) return '';

        return '<section class="spec-section"><h2 class="spec-section__title">Expected response</h2>' + rows + '</section>';
    }

    function chip(text) {
        return text ? '<span>' + esc(text) + '</span>' : '';
    }

    function docHtml(entry) {
        var op = entry.op;
        var body = payload(op);
        var deprecated = op.deprecated ? '<span class="badge-deprecated">Deprecated</span>' : '';

        return '<article class="endpoint endpoint--webhook">' +
            '<div class="request-line"><span class="method m-hook">hook</span>' +
                '<span class="path">' + esc(entry.name) + '</span>' + deprecated +
                '<button class="endpoint__link" id="endpointLink" type="button" title="Copy webhook link">Link</button></div>' +
            '<h1 class="endpoint__summary" tabindex="-1">' + esc(op.summary || entry.name) + '</h1>' +
            '<div class="endpoint__meta">' +
                chip(entry.section) +
                chip('Webhook') +
                chip(entry.method.toUpperCase()) +
                chip(otherMediaType(body)) +
                chip(op.operationId) +
            '</div>' +
            '<p class="endpoint__direction">Sent by the API to your endpoint.</p>' +
            (op.description ? '<div class="endpoint__desc">' + deps.block(op.description) + '</div>' : '') +
            payloadSection(body) +
            responseSection(op.responses) +
        '</article>';
    }

    function panelHtml(entry) {
        var body = payload(entry.op);
        if (!body) return noPayload();

        if (body.media.example === undefined && !body.media.schema) return '<p class="row__desc">No example</p>';

        var value = body.media.example !== undefined ? body.media.example : deps.sample(body.schema);

        return '<pre class="example-code" id="webhookExample">' +
                deps.highlightJson(esc(JSON.stringify(value, null, 2))) + '</pre>' +
            '<button class="snippet__copy" id="webhookExampleCopy" type="button">Copy</button>';
    }

    /* JSON is the expected payload, so only another media type is named. */
    function otherMediaType(body) {
        return body && body.mediaType !== 'application/json' ? body.mediaType : '';
    }

    function mediaNote(body) {
        var mediaType = otherMediaType(body);

        return mediaType ? '<span class="spec-section__media">' + esc(mediaType) + '</span>' : '';
    }

    function callbackPayload(op) {
        var body = payload(op);
        if (!body) return noPayload();

        return '<div class="callback__label">Payload' + mediaNote(body) + '</div><div class="callback__payload">' +
            (deps.rowsFromSchema(body.schema) || '<p class="row__desc">' + esc(deps.schemaType(body.schema)) + '</p>') +
            '</div>';
    }

    function callbackBlock(name, expression, method, op) {
        return '<div class="callback">' +
            '<h3 class="callback__name">' + esc(name) + '</h3>' +
            '<div class="callback__request"><span class="method m-' + method + '">' + method + '</span>' +
                '<code class="callback__expr">' + esc(expression) + '</code></div>' +
            (op.summary ? '<p class="callback__summary">' + esc(op.summary) + '</p>' : '') +
            (op.description ? '<div class="callback__desc">' + deps.block(op.description) + '</div>' : '') +
            callbackPayload(op) +
            responseRows(op.responses) +
        '</div>';
    }

    /* The requests an operation makes back to the caller: one block per name, expression and method. */
    function callbacksHtml(op) {
        var callbacks = isObject(op.callbacks) ? op.callbacks : {};
        var blocks = [];

        Object.keys(callbacks).forEach(function (name) {
            var expressions = isObject(callbacks[name]) ? callbacks[name] : {};

            Object.keys(expressions).forEach(function (expression) {
                var item = expressions[expression];
                if (!isObject(item)) return;

                deps.METHODS.filter(function (method) { return isObject(item[method]); }).forEach(function (method) {
                    blocks.push(callbackBlock(name, expression, method, item[method]));
                });
            });
        });

        if (!blocks.length) return '';

        return '<section class="spec-section callbacks"><h2 class="spec-section__title">Callbacks</h2>' +
            blocks.join('') + '</section>';
    }

    return { entries: entries, docHtml: docHtml, panelHtml: panelHtml, callbacksHtml: callbacksHtml };
}
