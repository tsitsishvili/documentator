/*
 * Documentator — built-in explorer entrypoint.
 * Tiny on purpose: the readable app code lives in core.js, snippets.js, overview.js and webhooks.js.
 */
var version = new URL(import.meta.url).searchParams.get('v') || '1';
var suffix = '?v=' + encodeURIComponent(version);

Promise.all([
    import('./core.js' + suffix),
    import('./snippets.js' + suffix),
    import('./overview.js' + suffix),
    import('./webhooks.js' + suffix),
]).then(function (modules) {
    modules[0].start({
        createSnippetController: modules[1].createSnippetController,
        createOverview: modules[2].createOverview,
        createWebhooks: modules[3].createWebhooks,
    });
}, function (error) {
    // Reported like a failed spec load: core.js may be the module that is missing.
    var app = document.getElementById('app');
    app.dataset.state = 'error';
    var message = app.querySelector('.boot__msg');
    if (message) message.textContent = 'The API explorer could not load. Try reloading the page.';
    console.error(error);
});
