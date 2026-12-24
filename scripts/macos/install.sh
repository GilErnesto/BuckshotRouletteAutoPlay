#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
source "$here/find-game.sh"

if [ -f "$cfg" ] && ! grep -q '^BuckBot=' "$cfg"; then
	echo "já existe um override.cfg que não é do bot: $cfg" >&2
	exit 1
fi
bottle="${game%%/drive_c/*}"
for saves in "$bottle/drive_c/users"/*/"AppData/Roaming/Godot/app_userdata/Buckshot Roulette"; do
	if [ ! -d "$root/backup" ] && compgen -G "$saves/*.shell" > /dev/null; then
		mkdir "$root/backup"
		cp "$saves"/*.shell "$root/backup/"
		echo "saves copiados para $root/backup"
	fi
done
printf '[autoload]\n\nBuckBot="*Z:%s/mod/bot.gd"\n' "$root" > "$cfg"
echo "bot instalado: $cfg"
