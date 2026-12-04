extends Node
class_name GFChaseBrain
## Lightweight reusable chase-and-contact-attack brain for a CharacterBody2D actor.

signal attack_requested(target: Node2D)

@export var target_path: NodePath
@export_range(1.0, 2000.0, 1.0) var move_speed: float = 120.0
@export_range(0.0, 1000.0, 1.0) var attack_range: float = 28.0
@export_range(0.05, 30.0, 0.05) var attack_interval: float = 1.0

var target: Node2D
var _attack_cooldown: float = 0.0


func _ready() -> void:
	if not target_path.is_empty():
		target = get_node_or_null(target_path) as Node2D


func _physics_process(delta: float) -> void:
	var actor := get_parent() as CharacterBody2D
	if actor == null or not is_instance_valid(target):
		return

	_attack_cooldown = maxf(0.0, _attack_cooldown - delta)
	actor.velocity = calculate_velocity(actor.global_position, target.global_position)

	if is_target_in_attack_range(actor.global_position, target.global_position):
		if _attack_cooldown <= 0.0:
			_attack_cooldown = attack_interval
			attack_requested.emit(target)

	actor.move_and_slide()


## Returns the desired velocity without moving the actor; useful for AI tests.
func calculate_velocity(actor_position: Vector2, target_position: Vector2) -> Vector2:
	var offset := target_position - actor_position
	if offset.length() <= attack_range or offset.is_zero_approx():
		return Vector2.ZERO
	return offset.normalized() * move_speed


func is_target_in_attack_range(actor_position: Vector2, target_position: Vector2) -> bool:
	return actor_position.distance_to(target_position) <= attack_range
