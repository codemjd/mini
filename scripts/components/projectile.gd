extends Area2D
class_name GFProjectile
## Reusable straight-line projectile that damages actors with a Health child.

@export_range(1.0, 3000.0, 1.0) var speed: float = 520.0
@export_range(1, 10000, 1) var damage: int = 20
@export_range(0.05, 30.0, 0.05) var lifetime: float = 2.5

var direction: Vector2 = Vector2.RIGHT
var owner_actor: Node2D


func _ready() -> void:
    collision_layer = 0
    collision_mask = 1
    monitoring = true
    var collision := CollisionShape2D.new()
    var shape := CircleShape2D.new()
    shape.radius = 6.0
    collision.shape = shape
    add_child(collision)
    body_entered.connect(_on_body_entered)


func launch(start_position: Vector2, travel_direction: Vector2, source: Node2D = null) -> void:
    global_position = start_position
    owner_actor = source
    direction = travel_direction.normalized()
    if direction.is_zero_approx():
        direction = Vector2.RIGHT


func get_travel_velocity() -> Vector2:
    return direction * speed


func _physics_process(delta: float) -> void:
    global_position += get_travel_velocity() * delta
    lifetime -= delta
    if lifetime <= 0.0:
        queue_free()


## Applies damage directly; returns zero when the body has no compatible health.
func apply_hit(body: Node2D) -> int:
    if body == owner_actor:
        return 0
    var health = body.get_node_or_null("Health")
    if health == null or not health.has_method("apply_damage"):
        return 0
    return health.apply_damage(damage)


func _on_body_entered(body: Node2D) -> void:
    if body == owner_actor:
        return
    apply_hit(body)
    queue_free()


func _draw() -> void:
    draw_circle(Vector2.ZERO, 6.0, Color("#ffe28a"))
    draw_circle(Vector2.ZERO, 2.5, Color("#ffffff"))
