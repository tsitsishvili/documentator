/*
 * Sets <html data-theme> before first paint. A classic script, loaded ahead of
 * the stylesheet, so the page never flashes the wrong theme.
 */
(function () {
    'use strict';

    var KEY = 'documentator:theme';
    var MODES = ['auto', 'light', 'dark'];
    var root = document.documentElement;
    var lightQuery = window.matchMedia('(prefers-color-scheme: light)');
    // The reader's choice when storage refused to take it.
    var unsaved = null;

    function isMode(value) {
        return MODES.indexOf(value) !== -1;
    }

    function stored() {
        try {
            return window.localStorage.getItem(KEY);
        } catch (e) {
            return null;
        }
    }

    function preference() {
        if (unsaved) return unsaved;

        var saved = stored();
        if (isMode(saved)) return saved;

        var fallback = root.getAttribute('data-theme-default');
        return isMode(fallback) ? fallback : 'auto';
    }

    function resolved() {
        var mode = preference();
        if (mode !== 'auto') return mode;
        return lightQuery.matches ? 'light' : 'dark';
    }

    function apply() {
        var theme = resolved();
        root.setAttribute('data-theme', theme);
        // So the canvas has the right scheme before the stylesheet arrives.
        root.style.colorScheme = theme;
    }

    function announce() {
        apply();
        document.dispatchEvent(new CustomEvent('documentator:themechange', {
            detail: { preference: preference(), resolved: resolved() },
        }));
    }

    function set(mode) {
        if (!isMode(mode)) return;

        try {
            window.localStorage.setItem(KEY, mode);
            unsaved = null;
        } catch (e) {
            unsaved = mode;
        }
        announce();
    }

    function cycle() {
        var next = MODES[(MODES.indexOf(preference()) + 1) % MODES.length];
        set(next);
        return next;
    }

    lightQuery.addEventListener('change', function () {
        if (preference() === 'auto') announce();
    });

    apply();

    window.DocumentatorTheme = {
        preference: preference,
        resolved: resolved,
        set: set,
        cycle: cycle,
    };
})();
