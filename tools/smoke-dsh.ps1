param(
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'Programs/DeepSeek Harness'),
    [string]$Archive,
    [switch]$EntryOnly
)
$ErrorActionPreference = 'Stop'
$install = (Resolve-Path -LiteralPath $InstallDir).Path
if (!$Archive) {
    $project = Split-Path $PSScriptRoot -Parent
    $manifest = Get-Content -Raw -LiteralPath (Join-Path $project 'plugin/package.json') | ConvertFrom-Json
    $suffix = if ($EntryOnly) { '-entry' } else { '' }
    $Archive = Join-Path $project ('dist/{0}-{1}{2}.tgz' -f $manifest.name, $manifest.version, $suffix)
}
$archivePath = (Resolve-Path -LiteralPath $Archive).Path
$wcTemp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$work = Join-Path $wcTemp ('wishcoding-dsh-' + [guid]::NewGuid().ToString('N'))
$cli = Join-Path $install 'resources/runtime/cli/bin/dsh.cmd'
$electron = Join-Path $install 'DeepSeek Harness.exe'
$modules = Join-Path $install 'resources/app.asar/dsh/node_modules'
$previousDsh = $env:DSH_HOME
$previousElectron = $env:ELECTRON_RUN_AS_NODE
try {
    [IO.Directory]::CreateDirectory($work) | Out-Null
    $env:DSH_HOME = $work
    & $cli --version
    if ($LASTEXITCODE -ne 0) { throw 'DSH CLI version check failed' }
    & $cli plugin --profile headless add $archivePath
    if ($LASTEXITCODE -ne 0) { throw 'DSH package installation failed' }
    $config = & $cli --profile headless --dump-config
    if ($LASTEXITCODE -ne 0 -or ($config -join "\n") -notmatch 'name: dsh-wishcoding/dsh') {
        throw 'DSH did not compose the installed WishCoding patch'
    }
    Write-Output 'PASS actual DSH install and composed patch'
    $bundle = Join-Path $work 'profiles/headless/node_modules/dsh-wishcoding'
    $env:ELECTRON_RUN_AS_NODE = '1'
    $argsForSmoke = @($electron, (Join-Path $PSScriptRoot 'smoke-dsh.mjs'), $modules, $bundle, $work)
    if ($EntryOnly) { $argsForSmoke += '--entry-only' }
    & node -e 'const { spawnSync } = require("node:child_process"); const [exe, ...args] = process.argv.slice(1); const result = spawnSync(exe, args, { stdio: "inherit", windowsHide: true }); if (result.error) throw result.error; process.exitCode = result.status ?? 1' -- @argsForSmoke
    if ($LASTEXITCODE -ne 0) { throw 'DSH registry smoke test failed' }
} finally {
    $env:DSH_HOME = $previousDsh
    $env:ELECTRON_RUN_AS_NODE = $previousElectron
    $resolved = [IO.Path]::GetFullPath($work)
    if ((Split-Path $resolved -Parent).TrimEnd('\','/') -eq $wcTemp.TrimEnd('\','/') -and
        (Split-Path $resolved -Leaf) -match '^wishcoding-dsh-[a-f0-9]{32}$' -and (Test-Path -LiteralPath $resolved)) {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
