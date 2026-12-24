#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
steam="${STEAM_DIR:-$HOME/.local/share/Steam}/steamapps"
game="${GAME_DIR:-$steam/common/Buckshot Roulette/Buckshot Roulette_windows}"
saves="$steam/compatdata/2835570/pfx/drive_c/users/steamuser/AppData/Roaming/Godot/app_userdata/Buckshot Roulette"
cfg="$game/override.cfg"

if [ ! -d "$game" ]; then
	echo "não encontrei o jogo em: $game (define GAME_DIR)" >&2
	exit 1
fi
if [ -f "$cfg" ] && ! grep -q '^BuckBot=' "$cfg"; then
	echo "já existe um override.cfg que não é do bot: $cfg" >&2
	exit 1
fi
if [ ! -d "$root/backup" ] && compgen -G "$saves/*.shell" > /dev/null; then
	mkdir "$root/backup"
	cp "$saves"/*.shell "$root/backup/"
	echo "saves copiados para $root/backup"
fi
printf '[autoload]\n\nBuckBot="*Z:%s/mod/bot.gd"\n' "$root" > "$cfg"
echo "bot instalado: $cfg"
