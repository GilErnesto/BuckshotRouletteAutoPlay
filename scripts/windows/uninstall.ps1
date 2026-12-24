$ErrorActionPreference= 'Stop'
. (Join-Path $PSScriptRoot 'find-game.ps1')

if ($ours) {
    Remove-Item $cfg
    Write-Host 'bot removido'
} else {
    Write-Host 'o bot não está instalado'
}
