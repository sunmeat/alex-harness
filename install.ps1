# Compatible with Windows PowerShell 5.1 / PowerShell 7.
# Installs only the published, bundled skills. No profile or plugin changes.
[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME '.dsh' }),
    [string[]]$Skill = @()
)
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'skills'
$target = Join-Path $DshHome 'skills'
if (-not (Test-Path -LiteralPath $DshHome -PathType Container)) {
    throw 'Harness home not found. Launch official Harness once or specify -DshHome.'
}
$available = @(Get-ChildItem -LiteralPath $source -Directory | Where-Object {
    Test-Path -LiteralPath (Join-Path $_.FullName 'SKILL.md') -PathType Leaf
})
if ($Skill.Count -gt 0) {
    foreach ($name in $Skill) {
        if ($name -notin $available.Name) { throw "Unknown skill: $name" }
    }
    $available = @($available | Where-Object { $_.Name -in $Skill })
}
if (Test-Path -LiteralPath $target) {
    $root = Get-Item -LiteralPath $target -Force
    if (-not $root.PSIsContainer -or ($root.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Skill directory is not a regular directory; inspect it manually.'
    }
}
foreach ($item in $available) {
    $dest = Join-Path $target $item.Name
    if (Test-Path -LiteralPath $dest) {
        Write-Host "SKIP (existing): $($item.Name)"
        continue
    }
    if ($PSCmdlet.ShouldProcess($dest, 'Install skill')) {
        New-Item -ItemType Directory -Path $dest -ErrorAction Stop | Out-Null
        try {
            Copy-Item -LiteralPath (Join-Path $item.FullName 'SKILL.md') -Destination (Join-Path $dest 'SKILL.md') -ErrorAction Stop
        } catch {
            Remove-Item -LiteralPath $dest -ErrorAction SilentlyContinue
            throw
        }
        Write-Host "INSTALLED: $($item.Name)"
    }
}
Write-Host 'Done. Start a new Harness chat. Existing skills and settings were not replaced.'
