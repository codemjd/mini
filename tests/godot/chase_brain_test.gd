extends SceneTree

const ChaseBrain = preload("res://scripts/components/chase_brain.gd")


func _initialize() -> void:
	var brain = ChaseBrain.new()
	brain.move_speed = 150.0
	brain.attack_range = 30.0
	root.add_child(brain)
	await process_frame

	var velocity: Vector2 = brain.calculate_velocity(Vector2.ZERO, Vector2(100, 0))
	if not velocity.is_equal_approx(Vector2(150, 0)):
		_fail("Chase brain must move toward a distant target at configured speed.")
		return

	velocity = brain.calculate_velocity(Vector2.ZERO, Vector2(0, 20))
	if not velocity.is_zero_approx():
		_fail("Chase brain must stop when the target is inside attack range.")
		return

	if not brain.is_target_in_attack_range(Vector2.ZERO, Vector2(30, 0)):
		_fail("Attack range must include its exact boundary.")
		return
	if brain.is_target_in_attack_range(Vector2.ZERO, Vector2(30.1, 0)):
		_fail("Attack range must reject targets beyond its boundary.")
		return

	print("GFChaseBrain tests passed.")
	quit(0)


func _fail(reason: String) -> void:
	push_error(reason)
	quit(1)
