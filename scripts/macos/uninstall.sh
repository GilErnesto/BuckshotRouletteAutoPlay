#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/find-game.sh"

if [ -f "$cfg" ] && grep -q '^BuckBot=' "$cfg"; then
	rm "$cfg"
	echo "bot removido"
else
	echo "o bot não está instalado"
fi
