extends RefCounted

const ITEMS= ["magnifying glass", "beer", "cigarettes", "handcuffs", "handsaw", "burner phone", "inverter", "adrenaline", "expired medicine"]
const INVERTER= 6

var live= 0
var blank= 0
var known= {}
var flip= false
var phone_pending= false
var _size= 0
var _chamber= ""
var _inverters= 0
var _own_inverters= 0

func update(game):
	var shells= game.node("ShellSpawner")
	var rounds= game.node("RoundManager")
	if shells == null or rounds == null:
		reset()
		return
	var sequence= shells.sequenceArray
	var size= sequence.size()
	_watch_dealer(game)
	if size > _size:
		_load(rounds)
	elif size == _size - 1:
		_eject(_chamber)
	_size= size
	_chamber= sequence[0] if size > 0 else ""
	if phone_pending:
		_read_phone(game)

func reset():
	_size= 0
	_chamber= ""
	_inverters= 0
	_own_inverters= 0
	live= 0
	blank= 0
	known= {}
	flip= false
	phone_pending= false

func invert():
	if not known.has(0):
		flip= not flip
		return
	var was_live= known[0]
	known[0]= not was_live
	live+= -1 if was_live else 1
	blank+= 1 if was_live else -1

func magnify():
	var is_live= _chamber == "live"
	if flip:
		flip= false
		live+= 1 if is_live else -1
		blank+= -1 if is_live else 1
	known[0]= is_live

func use_inverter():
	_own_inverters+= 1
	invert()

func await_phone(game):
	var phone= game.node("BurnerPhone")
	if phone != null and phone.dia.dialogueUI != null:
		phone.dia.dialogueUI.text= ""
	phone_pending= true

func table(game, player_side):
	var out= []
	var items= game.node("ItemManager")
	if items == null:
		return out
	for child in items.itemSpawnParent.get_children():
		if child.is_queued_for_deletion() or child.get_child_count() < 2:
			continue
		var branch= child.get_child(1)
		if not "itemName" in branch or branch.isPlayerSide != player_side:
			continue
		if ITEMS.has(branch.itemName):
			out.append({"node": child, "name": branch.itemName})
	return out

func counts(game, player_side):
	var out= [0, 0, 0, 0, 0, 0, 0, 0, 0]
	for item in table(game, player_side):
		out[ITEMS.find(item.name)]+= 1
	return out

func state(game):
	var rounds= game.node("RoundManager")
	var hp= [int(rounds.health_player), int(rounds.health_opponent)]
	var positions= []
	var dealer= game.node("DealerIntelligence")
	var skip_pending= rounds.dealerCuffed and not (dealer != null and dealer.dealerAboutToBreakFree)
	for i in known:
		if i > 0:
			positions.append({"pos": i + 1, "live": known[i]})
	var cur= "unknown"
	if known.has(0):
		cur= "live" if known[0] else "blank"
	return {
		"hp": hp,
		"max": max(int(rounds.roundArray[0].startingHealth), max(hp[0], hp[1])),
		"live": live,
		"blank": blank,
		"cur": cur,
		"flip": flip,
		"known": positions,
		"items": [counts(game, true), counts(game, false)],
		"dealerOrder": "".join(table(game, false).map(func(item): return str(ITEMS.find(item.name)))),
		"dealerCuffed": skip_pending,
		"noCuff": rounds.dealerCuffed,
		"sawActive": rounds.barrelSawedOff,
	}

func _load(rounds):
	var current= rounds.roundArray[rounds.currentRound]
	live= current.amountLive
	blank= current.amountBlank
	known= {}
	flip= false
	phone_pending= false

func _eject(shell):
	if shell == "":
		return
	var is_live= shell == "live"
	if flip and not known.has(0):
		is_live= not is_live
	if is_live:
		live= max(live - 1, 0)
	else:
		blank= max(blank - 1, 0)
	var shifted= {}
	for i in known:
		if i > 0:
			shifted[i - 1]= known[i]
	known= shifted
	flip= false

func _watch_dealer(game):
	var now= counts(game, false)[INVERTER] + counts(game, true)[INVERTER]
	for i in range(_inverters - now):
		if _own_inverters > 0:
			_own_inverters-= 1
		else:
			invert()
	_inverters= now

func _read_phone(game):
	var phone= game.node("BurnerPhone")
	if phone == null or phone.dia.dialogueUI == null:
		return
	var text= phone.dia.dialogueUI.text
	for i in range(1, 7):
		if not text.begins_with(tr(tr("SEQUENCE%d" % (i + 1))) + "\n"):
			continue
		if text.ends_with(tr(tr("LIVEROUND") % "")):
			known[i]= true
			phone_pending= false
		elif text.ends_with(tr(tr("BLANKROUND") % "")):
			known[i]= false
			phone_pending= false
