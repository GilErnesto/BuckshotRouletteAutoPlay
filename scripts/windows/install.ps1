$ErrorActionPreference= 'Stop'
. (Join-Path $PSScriptRoot 'find-game.ps1')
$root= (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

if ((Test-Path $cfg) -and -not $ours) {
    Write-Error "já existe um override.cfg que não é do bot: $cfg"
    exit 1
}
$saves= Join-Path $env:APPDATA 'Godot\app_userdata\Buckshot Roulette'
$backup= Join-Path $root 'backup'
if (-not (Test-Path $backup) -and (Test-Path (Join-Path $saves '*.shell'))) {
    New-Item -ItemType Directory $backup | Out-Null
    Copy-Item (Join-Path $saves '*.shell') $backup
    Write-Host "saves copiados para $backup"
}
$mod= (Join-Path $root 'mod\bot.gd') -replace '\\', '/'
[IO.File]::WriteAllText($cfg, "[autoload]`n`nBuckBot=`"*$mod`"`n")
Write-Host "bot instalado: $cfg"
