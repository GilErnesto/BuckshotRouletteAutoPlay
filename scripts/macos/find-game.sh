relative="drive_c/Program Files (x86)/Steam/steamapps/common/Buckshot Roulette/Buckshot Roulette_windows"
game="${GAME_DIR:-}"
if [ -z "$game" ]; then
	for bottle in "$HOME/Library/Application Support/CrossOver/Bottles"/* "$HOME/Library/Containers/com.isaacmarovitz.Whisky/Bottles"/*; do
		if [ -d "$bottle/$relative" ]; then
			game="$bottle/$relative"
			break
		fi
	done
fi
if [ ! -d "$game" ]; then
	echo "não encontrei o jogo (define GAME_DIR com a pasta Buckshot Roulette_windows)" >&2
	exit 1
fi
cfg="$game/override.cfg"
