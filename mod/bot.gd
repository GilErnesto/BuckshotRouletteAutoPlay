extends Node

const NAME= "beirao"
const PORT= 47621
const SPEED_FIRST_SET= 8.0
const SPEED= 20.0
const SPEEDS= [0, 1, 2, 4, 8, 12, 20]
const LIMITS= [0, 100000, 250000, 500000, 1000000, 2000000, 4000000, 8000000, 16000000]
const SETTINGS= "user://buckbot.cfg"
const PHONE= 5
const INVERTER= 6
const MAGNIFIER= 0
const ADRENALINE= 7

var observer
var nodes= {}
var scene_id= 0
var busy= false
var paused= false
var finished= false
var cashing= false
var thinking= false
var pills_taken= false
var doubles= 0
var restarting= false
var alive= false
var pending_steal= -1
var socket= StreamPeerTCP.new()
var autostart= OS.get_environment("BUCKBOT_AUTOSTART") != ""
var speed_override= OS.get_environment("BUCKBOT_SPEED").to_float()
var log_file
var no_board
var overlay
var speed= 0
var limit= 0
var plan= []
var chance= -1.0
var score= 0

func _ready():
	process_mode= Node.PROCESS_MODE_ALWAYS
	process_priority= 1000
	var log_path= OS.get_environment("BUCKBOT_LOG")
	if log_path != "":
		log_file= FileAccess.open(log_path, FileAccess.WRITE)
	observer= load(get_script().resource_path.get_base_dir() + "/observe.gd").new()
	_load_settings()
	overlay= load(get_script().resource_path.get_base_dir() + "/overlay.gd").new()
	add_child(overlay)
	overlay.refresh(self)
	note("carregado; conquistas ligadas, leaderboard bloqueada")

func _input(event):
	if not (event is InputEventKey and event.pressed and not event.echo):
		return
	if event.keycode == KEY_F5:
		overlay.visible= not overlay.visible
	elif event.keycode == KEY_F6 or event.keycode == KEY_F7:
		speed= _step_in(SPEEDS, speed, -1 if event.keycode == KEY_F6 else 1)
		_save_settings()
	elif event.keycode == KEY_F8:
		paused= not paused
		note("em pausa" if paused else "a jogar")
	elif event.keycode == KEY_F9 or event.keycode == KEY_F10:
		limit= _step_in(LIMITS, limit, -1 if event.keycode == KEY_F9 else 1)
		_save_settings()
	else:
		return
	overlay.refresh(self)

func _step_in(options, value, direction):
	return options[clampi(options.find(value) + direction, 0, options.size() - 1)]

func _load_settings():
	var file= ConfigFile.new()
	if file.load(SETTINGS) == OK:
		speed= file.get_value("bot", "speed", 0)
		limit= file.get_value("bot", "limit", 0)
	if OS.get_environment("BUCKBOT_LIMIT") != "":
		limit= OS.get_environment("BUCKBOT_LIMIT").to_int()

func _save_settings():
	var file= ConfigFile.new()
	file.set_value("bot", "speed", speed)
	file.set_value("bot", "limit", limit)
	file.save(SETTINGS)

func _process(_delta):
	_guard_leaderboard()
	var scene= get_tree().current_scene
	if scene == null:
		return
	if scene.get_instance_id() != scene_id:
		_enter(scene)
	observer.update(self)
	if finished:
		return
	_watch_death()
	if paused or finished:
		return
	_set_speed()
	if not busy:
		busy= true
		await _step(scene.scene_file_path.get_file())
		busy= false

func _guard_leaderboard():
	var ending= node("EndingManager")
	if ending == null:
		return
	if no_board == null:
		no_board= load(get_script().resource_path.get_base_dir() + "/noboard.gd").new()
	ending.board= no_board
	if ending.board != no_board:
		GlobalVariables.using_steam= false

func node(script_name):
	var found= nodes.get(script_name)
	return found if is_instance_valid(found) else null

func note(text):
	print("BOT ", text)
	if log_file != null:
		log_file.store_line("%d %s" % [Time.get_ticks_msec() / 1000, text])
		log_file.flush()

func can(branch):
	return is_instance_valid(branch) and branch.interactionAllowed

func wait(seconds):
	await get_tree().create_timer(seconds).timeout

func _set_speed():
	var wanted= speed_override if speed_override > 0 else float(speed)
	if wanted <= 0:
		wanted= SPEED_FIRST_SET if doubles == 0 else SPEED
	Engine.time_scale= 1.0 if thinking else wanted

func _enter(scene):
	scene_id= scene.get_instance_id()
	nodes= {}
	observer.reset()
	pending_steal= -1
	alive= false
	_index(scene)
	note("cena " + scene.scene_file_path)

func _index(at):
	var script= at.get_script()
	if script != null and not nodes.has(script.resource_path.get_file().get_basename()):
		nodes[script.resource_path.get_file().get_basename()]= at
	for child in at.get_children():
		_index(child)

func _watch_death():
	var rounds= node("RoundManager")
	if rounds == null or not pills_taken:
		return
	if rounds.health_player > 0:
		alive= true
	elif alive:
		alive= false
		_died()

func _died():
	note("morreu depois de %d dobros; tenta outra vez" % doubles)
	doubles= 0
	restarting= true
	pills_taken= false
	score= 0
	plan= []
	chance= -1.0
	overlay.refresh(self)

func _step(scene_name):
	if scene_name == "menu.tscn":
		var menu= node("MenuManager")
		if menu != null and (autostart or restarting):
			await wait(2.0)
			note("start")
			menu.Start()
			restarting= false
			await wait(8.0)
		return
	if restarting:
		await wait(3.0)
		get_tree().change_scene_to_file("res://scenes/menu.tscn")
		await wait(2.0)
		return
	if cashing:
		await _briefcase()
		return
	if await _intro() or await _waiver() or await _double():
		return
	if await _grab() or await _steal():
		return
	await _turn()

func _intro():
	var intro= node("IntroManager")
	if intro == null:
		return false
	if can(intro.intbranch_pillyes):
		note("toma os comprimidos")
		pills_taken= true
		intro.SelectedPill(true)
	elif can(intro.intbranch_pillbottle) and intro.allowingPills and not pills_taken:
		note("frasco de comprimidos")
		intro.Interaction_PillBottle()
	elif can(intro.intbranch_bathroomdoor) and not pills_taken and not intro.allowingPills:
		finished= true
		note("sem comprimidos na casa de banho; paro para não jogar a história")
	elif can(intro.intbranch_bathroomdoor):
		note("porta da casa de banho")
		intro.Interaction_BathroomDoor()
	elif can(intro.intbranch_backroomdoor):
		note("porta da sala")
		intro.Interaction_BackroomDoor()
	else:
		return false
	await wait(1.0)
	return true

func _waiver():
	var sign= node("SignatureManager")
	if sign == null:
		return false
	if can(sign.intrbranch_waiver):
		note("apanha o termo")
		sign.PickUpWaiver()
		await wait(1.0)
		return true
	if sign.intbranches.is_empty() or not can(sign.intbranches[0]) or not sign.btnParent_signature.visible:
		return false
	note("assina " + NAME)
	for letter in NAME:
		sign.GetInput(letter, "")
		await wait(0.2)
	sign.GetInput("", "enter")
	await wait(2.0)
	return true

func _double():
	var rounds= node("RoundManager")
	if rounds == null or not can(rounds.intbranch_yes):
		return false
	score= rounds.endscore
	if limit > 0 and score >= limit:
		note("limite atingido com %d pontos; levanta o dinheiro e para" % score)
		cashing= true
		rounds.Response(false)
		overlay.refresh(self)
		return true
	doubles+= 1
	note("dobra (%d), pontos %d" % [doubles, score])
	overlay.refresh(self)
	rounds.Response(true)
	await wait(3.0)
	return true

func _briefcase():
	var brief= node("BriefcaseMachine")
	if brief == null:
		return
	if can(brief.intbranch_L):
		brief.OpenLatch("L")
	elif can(brief.intbranch_R):
		brief.OpenLatch("R")
	elif can(brief.intbranch_lid):
		note("abre a mala com o dinheiro")
		cashing= false
		finished= true
		Engine.time_scale= 1.0
		brief.OpenLid()
		overlay.refresh(self)
		return
	else:
		return
	await wait(1.0)

func _grab():
	var items= node("ItemManager")
	if items == null:
		return false
	for slot in items.gridParentArray:
		var branch= slot.get_child(0)
		if can(branch) and items.activeItem != null and is_instance_valid(items.activeItem) and not items.gridOccupiedArray[branch.gridIndex]:
			note("pousa item no lugar %d" % branch.gridIndex)
			items.PlaceDownItem(branch.gridIndex)
			await wait(0.5)
			return true
	if can(items.interaction_intake):
		note("tira item da mala")
		items.GrabItem()
		await wait(1.0)
		return true
	return false

func _steal():
	var interaction= node("ItemInteraction")
	if interaction == null or not interaction.stealing or not interaction.stealing_fs:
		return false
	var choices= observer.table(self, false).filter(func(item): return item.name != "adrenaline")
	if choices.is_empty():
		return true
	var wanted= choices.filter(func(item): return observer.ITEMS.find(item.name) == pending_steal)
	var item= wanted[0] if not wanted.is_empty() else choices[0]
	note("rouba " + item.name)
	pending_steal= -1
	_use(item)
	await wait(1.0)
	return true

func _my_turn():
	var rounds= node("RoundManager")
	var permissions= node("PermissionManager")
	var shells= node("ShellSpawner")
	if rounds == null or permissions == null or shells == null or shells.sequenceArray.is_empty():
		return false
	if not rounds.deskUI_parent.visible or rounds.health_player <= 0 or rounds.health_opponent <= 0:
		return false
	for branch in permissions.interactionBranchArray:
		if branch.interactionAlias == "shotgun":
			return can(branch)
	return false

func _turn():
	if not _my_turn():
		return
	await wait(0.6)
	if not _my_turn():
		return
	var state= observer.state(self)
	var answer= await _ask(state)
	if answer == null or not _my_turn():
		return
	if not answer.ok:
		note("solver: " + answer.error)
		answer= {"ok": true, "a": {"t": "opp" if state.live >= state.blank else "self"}, "label": "recurso"}
	note("%s -> %s" % [JSON.stringify(state), answer.label])
	plan= answer.get("plan", [answer.label])
	chance= answer.get("win", -1.0)
	overlay.refresh(self)
	await _play(answer.a)

func _play(action):
	if action.t == "opp" or action.t == "self":
		var interaction= node("InteractionManager")
		interaction.InteractWith("shotgun")
		await wait(1.5)
		interaction.InteractWith("text dealer" if action.t == "opp" else "text you")
		await wait(2.0)
		return
	var index= int(action.i)
	if action.t == "adr":
		pending_steal= index
		index= ADRENALINE
	for item in observer.table(self, true):
		if observer.ITEMS.find(item.name) == index:
			_use(item)
			await wait(1.0)
			return
	note("item em falta " + observer.ITEMS[index])

func _use(item):
	var index= observer.ITEMS.find(item.name)
	if index == MAGNIFIER:
		observer.magnify()
	elif index == INVERTER:
		observer.use_inverter()
	elif index == PHONE:
		observer.await_phone(self)
	node("ItemInteraction").PickupItemFromTable(item.node, item.name)

func _ask(state):
	thinking= true
	var answer= await _request(state)
	thinking= false
	return answer

func _request(state):
	if socket.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		socket= StreamPeerTCP.new()
		socket.connect_to_host("127.0.0.1", PORT)
	var started= Time.get_ticks_msec()
	while socket.get_status() == StreamPeerTCP.STATUS_CONNECTING:
		socket.poll()
		await get_tree().process_frame
	if socket.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		note("sem solver: corre node server.js")
		await wait(3.0)
		return null
	socket.put_data((JSON.stringify(state) + "\n").to_utf8_buffer())
	var text= ""
	while not text.ends_with("\n"):
		socket.poll()
		if socket.get_status() != StreamPeerTCP.STATUS_CONNECTED or Time.get_ticks_msec() - started > 30000:
			socket.disconnect_from_host()
			return null
		var available= socket.get_available_bytes()
		if available > 0:
			text+= socket.get_utf8_string(available)
		else:
			await get_tree().process_frame
	return JSON.parse_string(text)
