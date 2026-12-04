extends Node2D

const GRAVITY := 1250.0
const MOVE_SPEED := 285.0
const JUMP_SPEED := -485.0
const LEVEL_END := 1760.0

var player: CharacterBody2D
var coins: Array[Vector2] = [Vector2(350, 405), Vector2(610, 335), Vector2(930, 285), Vector2(1240, 355), Vector2(1510, 285)]
var collected := 0
var finished := false
var hud: Label
var message: Label
var touch_layer: CanvasLayer


func _ready() -> void:
	_build_level()
	_build_player()
	_build_ui()
	_update_hud()


func _build_level() -> void:
	_add_platform(Vector2(900, 520), Vector2(2200, 100))
	_add_platform(Vector2(420, 425), Vector2(180, 24))
	_add_platform(Vector2(680, 355), Vector2(180, 24))
	_add_platform(Vector2(980, 305), Vector2(190, 24))
	_add_platform(Vector2(1280, 375), Vector2(190, 24))
	_add_platform(Vector2(1540, 305), Vector2(190, 24))


func _add_platform(center: Vector2, size: Vector2) -> void:
	var body := StaticBody2D.new()
	body.position = center
	var collision := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = size
	collision.shape = shape
	body.add_child(collision)
	add_child(body)


func _build_player() -> void:
	player = CharacterBody2D.new()
	player.position = Vector2(90, 430)
	var collision := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = Vector2(30, 44)
	collision.shape = shape
	player.add_child(collision)
	var camera := Camera2D.new()
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 5.0
	camera.limit_left = 0
	camera.limit_right = 1900
	camera.limit_top = 0
	camera.limit_bottom = 540
	player.add_child(camera)
	add_child(player)


func _build_ui() -> void:
	touch_layer = CanvasLayer.new()
	add_child(touch_layer)

	hud = Label.new()
	hud.position = Vector2(24, 18)
	hud.add_theme_font_size_override("font_size", 25)
	hud.add_theme_color_override("font_color", Color("#ffffff"))
	hud.add_theme_color_override("font_shadow_color", Color("#142238"))
	hud.add_theme_constant_override("shadow_offset_x", 2)
	hud.add_theme_constant_override("shadow_offset_y", 2)
	touch_layer.add_child(hud)

	message = Label.new()
	message.anchor_left = 0.5
	message.anchor_right = 0.5
	message.offset_left = -260
	message.offset_right = 260
	message.offset_top = 75
	message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message.add_theme_font_size_override("font_size", 25)
	message.add_theme_color_override("font_color", Color("#ffe28a"))
	touch_layer.add_child(message)

	_make_touch_button("◀", "move_left", Vector2(24, -112), Vector2(100, -24), false)
	_make_touch_button("▶", "move_right", Vector2(136, -112), Vector2(212, -24), false)
	_make_touch_button("JUMP", "jump", Vector2(-126, -112), Vector2(-24, -24), true)


func _make_touch_button(caption: String, action: String, top_left: Vector2, bottom_right: Vector2, from_right: bool) -> void:
	var button := Button.new()
	button.text = caption
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_size_override("font_size", 22)
	button.modulate = Color(1, 1, 1, 0.88)
	if from_right:
		button.anchor_left = 1.0
		button.anchor_right = 1.0
	else:
		button.anchor_left = 0.0
		button.anchor_right = 0.0
	button.anchor_top = 1.0
	button.anchor_bottom = 1.0
	button.offset_left = top_left.x
	button.offset_top = top_left.y
	button.offset_right = bottom_right.x
	button.offset_bottom = bottom_right.y
	touch_layer.add_child(button)
	button.button_down.connect(func() -> void: Input.action_press(action))
	button.button_up.connect(func() -> void: Input.action_release(action))


func _physics_process(delta: float) -> void:
	if finished:
		if Input.is_action_just_pressed("jump"):
			_restart_level()
		return

	var direction := Input.get_axis("move_left", "move_right")
	player.velocity.x = direction * MOVE_SPEED
	player.velocity.y += GRAVITY * delta
	if Input.is_action_just_pressed("jump") and player.is_on_floor():
		player.velocity.y = JUMP_SPEED
	player.move_and_slide()

	if player.position.y > 720:
		player.position = Vector2(90, 430)
		player.velocity = Vector2.ZERO

	for i in range(coins.size() - 1, -1, -1):
		if player.position.distance_to(coins[i]) < 38:
			coins.remove_at(i)
			collected += 1
			_update_hud()

	if player.position.x >= LEVEL_END:
		finished = true
		message.text = "Level complete! Press JUMP to play again."
	queue_redraw()


func _restart_level() -> void:
	collected = 0
	coins = [Vector2(350, 405), Vector2(610, 335), Vector2(930, 285), Vector2(1240, 355), Vector2(1510, 285)]
	player.position = Vector2(90, 430)
	player.velocity = Vector2.ZERO
	finished = false
	message.text = ""
	_update_hud()
	queue_redraw()


func _update_hud() -> void:
	hud.text = "CRYSTALS: %d / 5" % collected


func _draw() -> void:
	draw_rect(Rect2(-1000, -1000, 5000, 2000), Color("#172943"))
	draw_colored_polygon(PackedVector2Array([Vector2(-200, 470), Vector2(180, 130), Vector2(520, 470)]), Color("#254667"))
	draw_colored_polygon(PackedVector2Array([Vector2(300, 470), Vector2(780, 90), Vector2(1180, 470)]), Color("#203e5d"))
	draw_colored_polygon(PackedVector2Array([Vector2(1050, 470), Vector2(1480, 150), Vector2(1880, 470)]), Color("#294d6b"))

	draw_rect(Rect2(-200, 470, 2400, 150), Color("#315b50"))
	draw_rect(Rect2(-200, 470, 2400, 12), Color("#79bd78"))
	_draw_platform(Vector2(420, 425), Vector2(180, 24))
	_draw_platform(Vector2(680, 355), Vector2(180, 24))
	_draw_platform(Vector2(980, 305), Vector2(190, 24))
	_draw_platform(Vector2(1280, 375), Vector2(190, 24))
	_draw_platform(Vector2(1540, 305), Vector2(190, 24))

	for coin in coins:
		draw_circle(coin, 13, Color("#ffd45e"))
		draw_circle(coin, 7, Color("#fff1a8"))
		draw_arc(coin, 15, 0, TAU, 24, Color("#fff0a0"), 2.0)

	draw_rect(Rect2(LEVEL_END, 420, 18, 100), Color("#f5f1df"))
	draw_colored_polygon(PackedVector2Array([Vector2(LEVEL_END + 18, 420), Vector2(LEVEL_END + 90, 440), Vector2(LEVEL_END + 18, 462)]), Color("#f1a94b"))

	if is_instance_valid(player):
		var p := player.position
		draw_rect(Rect2(p.x - 15, p.y - 22, 30, 44), Color("#62c7ef"))
		draw_rect(Rect2(p.x - 9, p.y - 12, 5, 5), Color("#17314a"))
		draw_rect(Rect2(p.x + 4, p.y - 12, 5, 5), Color("#17314a"))
		draw_rect(Rect2(p.x - 8, p.y + 7, 16, 3), Color("#17314a"))


func _draw_platform(center: Vector2, size: Vector2) -> void:
	draw_rect(Rect2(center - size / 2.0, size), Color("#a87950"))
	draw_rect(Rect2(center - size / 2.0, Vector2(size.x, 7)), Color("#e8bd79"))
