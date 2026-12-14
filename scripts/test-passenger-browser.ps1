# Run from Windows with a prepared Flutter SDK and user_app dependencies.
param([string]$FlutterRoot = $env:FLUTTER_ROOT)
$ErrorActionPreference = 'Stop'
if (!$FlutterRoot) {
    $FlutterRoot = Split-Path (Split-Path (Get-Command flutter.bat).Source)
}
$FlutterRoot = (Resolve-Path -LiteralPath $FlutterRoot).Path
$previousRoot = $env:FLUTTER_ROOT
$temp = $null
$env:FLUTTER_ROOT = $FlutterRoot
$arguments = @('--suppress-analytics', '--no-version-check', 'test', '--no-pub',
    '--platform', 'chrome', '--dart-define=SAME_ORIGIN_AUTH=true',
    '--dart-define=API_BASE_URL=https://example.invalid/api', '-r', 'expanded',
    'test/browser_session_test.dart')
Push-Location (Join-Path $PSScriptRoot '../user_app')
try {
    $tools = Join-Path $FlutterRoot 'packages/flutter_tools'
    $version = (Get-Content "$FlutterRoot/bin/cache/flutter.version.json" -Raw | ConvertFrom-Json).frameworkVersion
    if ($version -ne '3.41.4') {
        & "$FlutterRoot/bin/flutter.bat" @arguments
    } else {
        # Flutter 3.41.4 compares a Windows filesystem path with a URL prefix.
        # Redirect only the tool package, never modify the SDK or app tests.
        $temp = Join-Path ([IO.Path]::GetTempPath()) ("busora-flutter-" + [guid]::NewGuid())
        New-Item -ItemType Directory -Path $temp | Out-Null
        Copy-Item -LiteralPath "$tools/lib" -Destination $temp -Recurse
        $file = "$temp/lib/src/test/flutter_web_platform.dart"
        $source = [IO.File]::ReadAllText($file)
        $old = 'final String fullPath = _fileSystem.path.fromUri(request.url);'
        if (($source.Split([string[]]@($old), [StringSplitOptions]::None)).Length -ne 2) {
            throw 'Unexpected Flutter test server source. Check the SDK version.'
        }
        $fixed = 'final String fullPath = request.url.path;'
        [IO.File]::WriteAllText($file, $source.Replace($old, $fixed))
        $config = Get-Content "$tools/.dart_tool/package_config.json" -Raw | ConvertFrom-Json
        foreach ($package in $config.packages) {
            if ($package.name -eq 'flutter_tools') {
                $package.rootUri = './'
            } elseif ($package.rootUri -notlike 'file:*') {
                throw 'Unexpected relative Flutter tool dependency.'
            }
        }
        [IO.File]::WriteAllText("$temp/package_config.json", ($config | ConvertTo-Json -Depth 20))
        & "$FlutterRoot/bin/cache/dart-sdk/bin/dart.exe" "--packages=$temp/package_config.json" "$tools/bin/flutter_tools.dart" @arguments
    }
    if ($LASTEXITCODE -ne 0) { throw "Flutter browser tests failed ($LASTEXITCODE)." }
} finally {
    Pop-Location
    $env:FLUTTER_ROOT = $previousRoot
    if ($temp -and (Test-Path -LiteralPath $temp)) {
        $resolved = (Resolve-Path -LiteralPath $temp).Path
        $parent = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path.TrimEnd('\')
        if ((Split-Path $resolved) -eq $parent -and
            (Split-Path $resolved -Leaf) -match '^busora-flutter-[0-9a-f-]{36}$') {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
