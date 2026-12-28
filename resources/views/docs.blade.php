<!doctype html>
<html lang="en" data-theme-default="{{ $theme }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <title>{{ $title }}</title>
    <script src="{{ $themeJsUrl }}"></script>
    <link rel="stylesheet" href="{{ $cssUrl }}">
    @if ($brand->favicon)<link rel="icon" href="{{ $brand->favicon }}">@endif
    @if (($brandCss = $brand->css()) !== '')<style>{!! $brandCss !!}</style>@endif
</head>
<body>
    <div id="app" data-state="loading">
        <div class="boot">
            <span class="boot__mark">{ }</span>
            <p class="boot__msg">Loading the API&hellip;</p>
            <noscript>This API explorer needs JavaScript enabled.</noscript>
        </div>
    </div>

    <script>
        window.__DOCUMENTATOR__ = {
            specUrl: @json($specUrl),
            title: @json($title),
            sections: @json($sections ?? []),
            currentSection: @json($currentSection ?? null),
            authStorage: @json($authStorage),
            logo: @json($brand->logo),
            logoDark: @json($brand->logoDark),
        };
    </script>
    <script type="module" src="{{ $jsUrl }}"></script>
</body>
</html>
