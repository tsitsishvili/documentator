/*
 * Documentator — webhook events: the sidebar entries, the webhook page and the example payload panel.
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

        return deps.schemaSection('Payload', body.schema, body.mediaType === 'application/json' ? null : body.mediaType);
    }

    function responseSection(responses) {
        var codes = Object.keys(responses || {});
        if (!codes.length) return '';

        return '<section class="spec-section"><h2 class="spec-section__title">Expected response</h2>' +
            codes.map(function (code) {
                var response = responses[code] || {};

                return '<div class="response-block"><div class="response-row">' +
                    '<span class="status-pill" data-class="' + deps.statusClass(+code) + '">' + esc(code) + '</span>' +
                    '<span class="response-row__desc">' + deps.inline(response.description || '') + '</span></div></div>';
            }).join('') +
            '</section>';
    }

    function chip(text) {
        return text ? '<span>' + esc(text) + '</span>' : '';
    }

    function docHtml(entry) {
        var op = entry.op;
        var body = payload(op);

        return '<article class="endpoint endpoint--webhook">' +
            '<div class="request-line"><span class="method m-hook">hook</span>' +
                '<span class="path">' + esc(entry.name) + '</span>' +
                '<button class="endpoint__link" id="endpointLink" type="button" title="Copy endpoint link">Link</button></div>' +
            '<h1 class="endpoint__summary" tabindex="-1">' + esc(op.summary || entry.name) + '</h1>' +
            '<div class="endpoint__meta">' +
                chip(entry.section) +
                chip('Webhook') +
                chip(entry.method.toUpperCase()) +
                chip(body && body.mediaType !== 'application/json' ? body.mediaType : '') +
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

        var value = body.media.example !== undefined ? body.media.example : deps.sample(body.schema);

        return '<pre class="example-code" id="webhookExample">' +
                deps.highlightJson(esc(JSON.stringify(value, null, 2))) + '</pre>' +
            '<button class="snippet__copy" id="webhookExampleCopy" type="button">Copy</button>';
    }

    return { entries: entries, docHtml: docHtml, panelHtml: panelHtml };
}
