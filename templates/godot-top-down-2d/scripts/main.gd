extends Node2D

const ARENA := Rect2(48, 48, 864, 444)
const PLAYER_SPEED := 250.0
const START := Vector2(120, 270)
const ENEMY_START := Vector2(760, 110)
const HealthComponent = preload("res://scripts/components/health_component.gd")
const ChaseBrain = preload("res://scripts/components/chase_brain.gd")
const Projectile = preload("res://scripts/components/projectile.gd")

var player: CharacterBody2D
var player_health
var enemy: CharacterBody2D
var enemy_health
var shards: Array[Vector2] = [
    Vector2(300, 130), Vector2(480, 105), Vector2(720, 160),
    Vector2(330, 390), Vector2(690, 390)
]
var collected := 0
var completed := false
var hud: Label
var message: Label
var touch_layer: CanvasLayer


func _ready() -> void:
    _build_player()
    _build_enemy()
    _build_ui()
    _update_hud()


func _build_player() -> void:
    player = CharacterBody2D.new()
    player.position = START
    var collision := CollisionShape2D.new()
    var shape := CircleShape2D.new()
    shape.radius = 15.0
    collision.shape = shape
    player.add_child(collision)
    player_health = HealthComponent.new()
    player_health.name = "Health"
    player_health.maximum_health = 100
    player.add_child(player_health)
    add_child(player)


func _build_enemy() -> void:
    enemy = CharacterBody2D.new()
    enemy.position = ENEMY_START
    var collision := CollisionShape2D.new()
    var shape := CircleShape2D.new()
    shape.radius = 16.0
    collision.shape = shape
    enemy.add_child(collision)
    enemy_health = HealthComponent.new()
    enemy_health.name = "Health"
    enemy_health.maximum_health = 50
    enemy.add_child(enemy_health)
    enemy_health.defeated.connect(_on_enemy_defeated)
    add_child(enemy)

    var brain: GFChaseBrain = ChaseBrain.new()
    brain.name = "ChaseBrain"
    brain.target = player
    brain.move_speed = 92.0
    brain.attack_range = 38.0
    brain.attack_interval = 1.2
    brain.attack_requested.connect(_on_enemy_attack)
    enemy.add_child(brain)


func _on_enemy_defeated() -> void:
    enemy.hide()
    enemy.collision_layer = 0
    enemy.collision_mask = 0
    var brain = enemy.get_node_or_null("ChaseBrain")
    if brain != null:
        brain.process_mode = Node.PROCESS_MODE_DISABLED
    message.text = "Enemy defeated! Collect the shards."


func _fire_at_enemy() -> void:
    if enemy_health.is_defeated:
        return
    var projectile: GFProjectile = Projectile.new()
    projectile.speed = 520.0
    projectile.damage = 20
    projectile.launch(player.global_position, enemy.global_position - player.global_position, player)
    add_child(projectile)


func _on_enemy_attack(_target: Node2D) -> void:
    if completed:
        return
    player_health.apply_damage(10)
    _update_hud()
    if player_health.is_defeated:
        completed = true
        message.text = "Caught! Press UP to try again."


func _build_ui() -> void:
    touch_layer = CanvasLayer.new()
    add_child(touch_layer)
    hud = Label.new()
    hud.position = Vector2(24, 16)
    hud.add_theme_font_size_override("font_size", 24)
    hud.add_theme_color_override("font_color", Color("#ffffff"))
    touch_layer.add_child(hud)
    message = Label.new()
    message.anchor_left = 0.5
    message.anchor_right = 0.5
    message.offset_left = -280
    message.offset_right = 280
    message.offset_top = 62
    message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    message.add_theme_font_size_override("font_size", 23)
    message.add_theme_color_override("font_color", Color("#ffe28a"))
    touch_layer.add_child(message)
    _make_touch_button("◀", "move_left", Vector2(24, -112), Vector2(100, -24))
    _make_touch_button("▶", "move_right", Vector2(136, -112), Vector2(212, -24))
    _make_touch_button("▲", "move_up", Vector2(80, -196), Vector2(156, -120))
    _make_touch_button("▼", "move_down", Vector2(80, -108), Vector2(156, -32))
    _make_touch_button("FIRE", "attack", Vector2(230, -112), Vector2(340, -24))


func _make_touch_button(caption: String, action: String, top_left: Vector2, bottom_right: Vector2) -> void:
    var button := Button.new()
    button.text = caption
    button.focus_mode = Control.FOCUS_NONE
    button.add_theme_font_size_override("font_size", 22)
    button.modulate = Color(1, 1, 1, 0.88)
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


func _physics_process(_delta: float) -> void:
    if completed:
        if Input.is_action_just_pressed("move_up"):
            _restart()
        return

    var direction := Input.get_vector("move_left", "move_right", "move_up", "move_down")
    player.velocity = direction * PLAYER_SPEED
    player.move_and_slide()
    player.position.x = clampf(player.position.x, ARENA.position.x + 16.0, ARENA.end.x - 16.0)
    player.position.y = clampf(player.position.y, ARENA.position.y + 16.0, ARENA.end.y - 16.0)
    if Input.is_action_just_pressed("attack"):
        _fire_at_enemy()

    for i in range(shards.size() - 1, -1, -1):
        if player.position.distance_to(shards[i]) < 30.0:
            shards.remove_at(i)
            collected += 1
            _update_hud()

    if player.position.distance_to(Vector2(850, 450)) < 34.0:
        if shards.is_empty():
            completed = true
            message.text = "Arena cleared! Press UP to play again."
        else:
            message.text = "Collect every shard first."

    queue_redraw()


func _restart() -> void:
    shards = [
        Vector2(300, 130), Vector2(480, 105), Vector2(720, 160),
        Vector2(330, 390), Vector2(690, 390)
    ]
    collected = 0
    completed = false
    player.position = START
    player.velocity = Vector2.ZERO
    player_health.reset()
    enemy.position = ENEMY_START
    enemy.velocity = Vector2.ZERO
    enemy_health.reset()
    enemy.show()
    enemy.collision_layer = 1
    enemy.collision_mask = 1
    var brain = enemy.get_node_or_null("ChaseBrain")
    if brain != null:
        brain.process_mode = Node.PROCESS_MODE_INHERIT
    message.text = ""
    _update_hud()
    queue_redraw()


func _update_hud() -> void:
    var enemy_state := "DEFEATED" if enemy_health.is_defeated else "ACTIVE"
    hud.text = "SHARDS: %d / 5    HP: %d    ENEMY: %s" % [collected, player_health.current_health, enemy_state]


func _draw() -> void:
    draw_rect(Rect2(Vector2.ZERO, Vector2(960, 540)), Color("#14283a"))
    draw_rect(ARENA, Color("#244b50"))
    draw_rect(ARENA, Color("#79bd78"), false, 5.0)
    for x in range(90, 900, 60):
        draw_line(Vector2(x, 52), Vector2(x, 488), Color("#315b5b"), 1.0)
    for y in range(90, 500, 60):
        draw_line(Vector2(52, y), Vector2(908, y), Color("#315b5b"), 1.0)
    for obstacle in [Rect2(430, 205, 95, 48), Rect2(180, 300, 70, 42), Rect2(680, 285, 105, 46)]:
        draw_rect(obstacle, Color("#526779"))
        draw_rect(obstacle, Color("#8296a6"), false, 3.0)
    for shard in shards:
        draw_colored_polygon(
            PackedVector2Array([
                shard + Vector2(0, -13), shard + Vector2(11, 0),
                shard + Vector2(0, 13), shard + Vector2(-11, 0)
            ]),
            Color("#ffd45e")
        )
        draw_circle(shard, 4.0, Color("#fff1a8"))
    draw_circle(Vector2(850, 450), 22.0, Color("#3dca9a") if shards.is_empty() else Color("#54796e"))
    draw_circle(Vector2(850, 450), 12.0, Color("#b5ffe0") if shards.is_empty() else Color("#a2b8aa"))
    if is_instance_valid(player):
        draw_circle(player.position, 16.0, Color("#62c7ef"))
        draw_circle(player.position + Vector2(-5, -4), 3.0, Color("#17314a"))
        draw_circle(player.position + Vector2(5, -4), 3.0, Color("#17314a"))
    if is_instance_valid(enemy):
        draw_circle(enemy.position, 17.0, Color("#ef6b6b"))
        draw_circle(enemy.position + Vector2(-5, -4), 3.0, Color("#401f2b"))
        draw_circle(enemy.position + Vector2(5, -4), 3.0, Color("#401f2b"))
