$game= $env:GAME_DIR
if (-not $game) {
    $steam= (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
    if ($steam) {
        $libraries= @($steam)
        $list= Join-Path $steam 'steamapps\libraryfolders.vdf'
        if (Test-Path $list) {
            $libraries+= Select-String -Path $list -Pattern '"path"\s+"([^"]+)"' |
                ForEach-Object { $_.Matches[0].Groups[1].Value -replace '\\\\', '\' }
        }
        $game= $libraries |
            ForEach-Object { Join-Path $_ 'steamapps\common\Buckshot Roulette\Buckshot Roulette_windows' } |
            Where-Object { Test-Path $_ } |
            Select-Object -First 1
    }
}
if (-not $game -or -not (Test-Path $game)) {
    Write-Error 'não encontrei o jogo (define GAME_DIR com a pasta Buckshot Roulette_windows)'
    exit 1
}
$cfg= Join-Path $game 'override.cfg'
$ours= (Test-Path $cfg) -and (Select-String -Path $cfg -Pattern '^BuckBot=' -Quiet)
