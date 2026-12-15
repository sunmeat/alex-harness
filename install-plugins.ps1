# Preview installer. Requires the dsh command installed by DeepSeek Harness Desktop.
[CmdletBinding(SupportsShouldProcess=$true)]
param([string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME '.dsh' }))
$ErrorActionPreference = 'Stop'
$names = @('dsh-uk-locale','dsh-sanya-branding','dsh-design-system','dsh-quick-links','dsh-skills-manager','dsh-usage','dsh-home','dsh-prompts','dsh-dots')
$profile = Join-Path $DshHome 'profiles\desktop'
$manifest = Join-Path $profile 'package.json'
if (!(Test-Path -LiteralPath $manifest -PathType Leaf)) { throw 'Desktop profile not found. Start the original app once, close it and retry.' }
if (Get-Process -Name 'DeepSeek Harness','dsh-cua-windows' -ErrorAction SilentlyContinue) { throw 'Close DeepSeek Harness completely before installing.' }
$cli = Get-Command dsh -ErrorAction Stop
$pkg = Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($name in $names) {
    $path = Join-Path (Join-Path $PSScriptRoot 'plugins') $name
    foreach ($file in @('package.json','index.js','client.js','cordis.patch.yml')) {
        if (!(Test-Path -LiteralPath (Join-Path $path $file) -PathType Leaf)) { throw "Missing: $name/$file. The plugin sources are not included." }
    }
    foreach ($section in @('dependencies','devDependencies','optionalDependencies')) {
        if ($pkg.$section -and $pkg.$section.PSObject.Properties[('@local/' + $name)]) { throw "Already installed: @local/$name. Use a clean test profile; this installer does not upgrade existing plugins." }
    }
}
if (!$PSCmdlet.ShouldProcess($profile, 'Back up configuration and install nine preview plugins')) { return }
$backup = Join-Path $DshHome ('backups\alex-harness-preview-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $backup -ErrorAction Stop | Out-Null
foreach ($file in @('package.json','cordis.patch.yml','pnpm-lock.yaml','pnpm-workspace.yaml')) {
    $src = Join-Path $profile $file
    if (Test-Path -LiteralPath $src -PathType Leaf) { Copy-Item -LiteralPath $src -Destination $backup }
}
Write-Host "Local configuration backup: $backup"
$previousHome = $env:DSH_HOME
try {
    $env:DSH_HOME = $DshHome
    foreach ($name in $names) {
        $path = Join-Path (Join-Path $PSScriptRoot 'plugins') $name
        Write-Host "Installing $name ..."
        & $cli.Name plugin --profile desktop add ('link:' + $path)
        if ($LASTEXITCODE -ne 0) { throw "Install failed: $name. Stop here; inspect the CLI output. Remove newly installed plugins using the official CLI before retrying." }
    }
    Write-Host 'Plugin registration completed. Keep this source directory in place. Start the application and verify each page.'
} finally { $env:DSH_HOME = $previousHome }
