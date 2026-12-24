/*
 * Documentator — the Overview page shown when no endpoint is selected.
 * Every value read from the OpenAPI document goes through esc, inline or block.
 */
export function createOverview(deps) {
    'use strict';

    var state = deps.state;
    var esc = deps.esc;

    function section(name, title, body) {
        return '<section class="spec-section overview__' + name + '">' +
            '<h2 class="spec-section__title">' + title + '</h2>' + body + '</section>';
    }

    function servers() {
        var listed = state.spec.servers;
        var list = listed && listed.length ? listed : state.servers.map(function (url) { return { url: url }; });
        var rows = list.map(function (server) {
            var description = server.description
                ? '<div class="row__desc">' + deps.inline(server.description) + '</div>' : '';

            return '<div class="row overview__server"><div class="row__name">' + esc(server.url) + '</div>' +
                description + '</div>';
        }).join('');

        return rows ? section('servers', 'Servers', rows) : '';
    }

    /* authHint names a location for apiKey only; these types use the header. */
    function schemeHint(scheme) {
        var type = scheme && scheme.type;
        var inHeader = type === 'http' || type === 'oauth2' || type === 'openIdConnect';

        return deps.authHint(scheme) + (inHeader ? ' · Authorization header' : '');
    }

    function authentication() {
        var schemes = deps.securitySchemes();
        var rows = Object.keys(schemes).map(function (key) {
            return '<div class="row overview__scheme"><div class="row__name">' + esc(key) + '</div>' +
                '<div class="row__type">' + esc(schemeHint(schemes[key])) + '</div></div>';
        }).join('');

        return rows ? section('auth', 'Authentication',
            rows + '<button class="btn-ghost" id="overviewAuth" type="button">Authorize</button>') : '';
    }

    function tagDescription(name) {
        var tags = Array.isArray(state.spec.tags) ? state.spec.tags : [];
        var match = tags.filter(function (tag) { return tag && tag.name === name; })[0];

        return (match && match.description) || '';
    }

    function card(group) {
        var version = group.version ? '<span class="overview-card__version">' + esc(group.version) + '</span>' : '';
        var description = tagDescription(group.tag);
        // The card is a button, so Markdown links keep their label only. The input
        // to inline() is escaped first, so the only anchors here are its own.
        var descriptionHtml = description
            ? '<span class="overview-card__desc">' + deps.inline(description).replace(/<a [^>]*>|<\/a>/g, '') + '</span>'
            : '';

        return '<button class="overview-card" type="button" data-first="' + esc(group.items[0].id) + '">' +
            '<span class="overview-card__head"><span class="overview-card__name">' + esc(group.tag) + '</span>' +
                version + '</span>' +
            descriptionHtml +
            '<span class="overview-card__count">' + esc(deps.plural(group.items.length, 'endpoint', 'endpoints')) + '</span>' +
            '</button>';
    }

    function groups() {
        var cards = deps.groups().map(card).join('');

        return cards
            ? '<section class="overview__groups"><h2 class="overview__heading">Endpoint groups</h2>' +
                '<div class="overview__grid">' + cards + '</div></section>'
            : '';
    }

    function webhookLink(entry) {
        var summary = entry.op.summary
            ? '<span class="overview-hook__summary">' + esc(entry.op.summary) + '</span>' : '';

        return '<li><a class="overview-hook" href="#' + esc(entry.slug) + '">' +
            '<span class="overview-hook__name">' + esc(entry.name) + '</span>' + summary + '</a></li>';
    }

    /* A webhook without a section belongs to every section. */
    function visibleWebhooks() {
        return state.webhooks.filter(function (entry) {
            return !state.sectionFilter || !entry.section || entry.section === state.sectionFilter;
        });
    }

    function webhookList(entries) {
        return entries.length
            ? '<section class="overview__webhooks"><h2 class="overview__heading">Webhook events</h2>' +
                '<ul class="overview__hooks">' + entries.map(webhookLink).join('') + '</ul></section>'
            : '';
    }

    /* The page the control sat on is gone; hand focus to the page it opened. */
    function open(id) {
        deps.select(id);
        var heading = document.querySelector('.endpoint__summary');
        if (heading) heading.focus({ preventScroll: true });
    }

    function render() {
        var info = state.spec.info || {};
        var version = info.version ? '<span class="overview__version">v' + esc(info.version) + '</span>' : '';
        var description = info.description
            ? '<div class="overview__desc endpoint__desc">' + deps.block(info.description) + '</div>' : '';
        var hooks = visibleWebhooks();
        var page = deps.el(
            '<article class="overview">' +
                '<header class="overview__head"><h1 class="overview__title">' + esc(info.title || 'API') + '</h1>' +
                    version + '</header>' +
                description + servers() + authentication() + groups() + webhookList(hooks) +
            '</article>'
        );

        var authButton = page.querySelector('#overviewAuth');
        if (authButton) authButton.addEventListener('click', deps.openAuth);
        page.querySelectorAll('.overview-card').forEach(function (button) {
            button.addEventListener('click', function () { open(button.dataset.first); });
        });
        page.querySelectorAll('.overview-hook').forEach(function (link, index) {
            link.addEventListener('click', function (event) {
                // A modified click keeps the browser's own behaviour, such as a new tab.
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                open(hooks[index].id);
            });
        });

        var doc = document.getElementById('doc');
        doc.textContent = '';
        doc.appendChild(page);
        doc.scrollTop = 0;
    }

    return { render: render };
}
