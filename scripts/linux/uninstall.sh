#!/usr/bin/env bash
set -euo pipefail
steam="${STEAM_DIR:-$HOME/.local/share/Steam}/steamapps"
game="${GAME_DIR:-$steam/common/Buckshot Roulette/Buckshot Roulette_windows}"
cfg="$game/override.cfg"

if [ -f "$cfg" ] && grep -q '^BuckBot=' "$cfg"; then
	rm "$cfg"
	echo "bot removido"
else
	echo "o bot não está instalado"
fi
