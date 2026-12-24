extends CanvasLayer

const TEXT= Color("e8e6df")
const MUTED= Color("b4b1a8")
const NEXT= Color("f2c14e")
const BACK= Color(0.05, 0.05, 0.05, 0.88)

var status= Label.new()
var settings= Label.new()
var next_move= Label.new()
var rest= Label.new()
var keys= Label.new()

func _init():
	layer= 100
	var style= StyleBoxFlat.new()
	style.bg_color= BACK
	style.set_content_margin_all(8)
	style.set_corner_radius_all(3)
	var panel= PanelContainer.new()
	panel.add_theme_stylebox_override("panel", style)
	panel.mouse_filter= Control.MOUSE_FILTER_IGNORE
	panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 8)
	panel.grow_horizontal= Control.GROW_DIRECTION_BEGIN
	var box= VBoxContainer.new()
	box.add_theme_constant_override("separation", 2)
	for label in [status, settings, next_move, rest, keys]:
		label.add_theme_font_size_override("font_size", 11)
		label.add_theme_color_override("font_color", TEXT)
		box.add_child(label)
	next_move.add_theme_color_override("font_color", NEXT)
	keys.add_theme_color_override("font_color", MUTED)
	keys.text= "F5 esconder   F8 pausa\nF6/F7 velocidade   F9/F10 limite"
	panel.add_child(box)
	add_child(panel)

func money(value):
	var text= str(value)
	var at= text.length() - 3
	while at > 0:
		text= text.insert(at, " ")
		at-= 3
	return text

func refresh(bot):
	var state= "bot a jogar"
	if bot.finished:
		state= "bot parado" if bot.limit == 0 or bot.score < bot.limit else "parou no limite"
	elif bot.paused:
		state= "bot em pausa"
	status.text= state if bot.score == 0 else "%s, ganho: %s" % [state, money(bot.score)]
	var fast= "automática" if bot.speed == 0 else "%dx" % bot.speed
	var cap= "sem limite" if bot.limit == 0 else money(bot.limit)
	settings.text= "velocidade: %s\nparar em: %s" % [fast, cap]
	next_move.visible= not bot.finished
	if bot.finished:
		rest.text= ""
	elif bot.plan.is_empty():
		next_move.text= "à espera da vez do bot"
		rest.text= ""
	else:
		var odds= "" if bot.chance < 0 else "  (%d%% de ganhar)" % roundi(bot.chance * 100)
		next_move.text= bot.plan[0] + odds
		rest.text= "\n".join(PackedStringArray(bot.plan.slice(1)))
	rest.visible= rest.text != ""
