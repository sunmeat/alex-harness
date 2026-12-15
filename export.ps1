# Maintainer-only: creates local REVIEW candidates. Never uploads or commits.
[CmdletBinding()]
param(
    [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME '.dsh' }),
    [string]$OutputDir = (Join-Path $HOME ("alex-harness-review-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))),
    [switch]$IncludeSkills
)
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $OutputDir) { throw 'Output directory must not exist.' }
$source = Join-Path $DshHome 'local-plugins'
if (-not (Test-Path -LiteralPath $source -PathType Container)) { throw 'local-plugins not found.' }
$rootFull = [IO.Path]::GetFullPath($DshHome).TrimEnd('\','/')
$outFull = [IO.Path]::GetFullPath($OutputDir)
if ($outFull.StartsWith($rootFull + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or $outFull -eq $rootFull) { throw 'Export outside Harness home.' }
$repoRoot = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\','/')
if ($outFull.StartsWith($repoRoot + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or $outFull -eq $repoRoot) { throw 'Export outside this repository.' }
$allow = @('dsh-design-system','dsh-dots','dsh-home','dsh-loki-runtime','dsh-model-selector','dsh-prompts','dsh-quick-links','dsh-sanya-branding','dsh-skills-manager','dsh-uk-locale','dsh-usage')
$excluded = @('node_modules','.git','.system','backups','logs','cache','dist','coverage','data','vault','secrets','sessions','credentials')
$extensions = @('.js','.mjs','.cjs','.ts','.tsx','.jsx','.json','.yaml','.yml','.md','.css','.svg','.txt')
$blockedNames = '(?i)(^\.|secret|credential|token|api[-_]?key|auth|cookie|session|ledger|private|\.lock$)'
$copied = New-Object 'System.Collections.Generic.List[string]'
function Copy-ReviewTree([string]$From,[string]$To) {
    $root = Get-Item -LiteralPath $From -Force
    if ($root.Attributes -band [IO.FileAttributes]::ReparsePoint) { return }
    foreach ($entry in Get-ChildItem -LiteralPath $From -Force) {
        if (($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -or ($entry.Name -match $blockedNames)) { continue }
        $dest = Join-Path $To $entry.Name
        if ($entry.PSIsContainer) {
            if ($entry.Name -notin $excluded) { Copy-ReviewTree $entry.FullName $dest }
        } elseif ($entry.Extension -in $extensions -and $entry.Length -le 5MB) {
            New-Item -ItemType Directory -Path $To -Force | Out-Null
            Copy-Item -LiteralPath $entry.FullName -Destination $dest
            $copied.Add($dest)
        }
    }
}
New-Item -ItemType Directory -Path $outFull | Out-Null
foreach ($name in $allow) {
    $from = Join-Path $source $name
    if (Test-Path -LiteralPath $from -PathType Container) {
        Copy-ReviewTree $from (Join-Path (Join-Path $outFull 'plugins') $name)
    }
}
if ($IncludeSkills) {
    $skills = Join-Path $DshHome 'skills'
    if (Test-Path -LiteralPath $skills -PathType Container) {
        Copy-ReviewTree $skills (Join-Path $outFull 'skills')
    }
}
$copied | Set-Content -LiteralPath (Join-Path $outFull 'REVIEW-FILES.txt') -Encoding UTF8
Write-Host "Review folder: $outFull"
Write-Warning 'Not sanitized. Review every file for secrets, personal data, licenses, absolute paths, and unsafe defaults. Never upload this directory blindly.'
Write-Host 'Profile manifests and global patches were intentionally not copied. Review them locally and recreate safe settings manually.'
