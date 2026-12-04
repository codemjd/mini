extends SceneTree

const HealthComponent = preload("res://scripts/components/health_component.gd")


func _initialize() -> void:
	var health = HealthComponent.new()
	health.maximum_health = 100
	root.add_child(health)
	await process_frame

	if health.current_health != 100:
		_fail("Initial health must equal maximum health.")
		return
	if health.apply_damage(30) != 30 or health.current_health != 70:
		_fail("Damage must reduce health by the applied amount.")
		return
	if health.heal(20) != 20 or health.current_health != 90:
		_fail("Healing must restore health.")
		return
	if health.heal(50) != 10 or health.current_health != 100:
		_fail("Healing must not exceed maximum health.")
		return
	if health.apply_damage(150) != 100 or health.current_health != 0 or not health.is_defeated:
		_fail("Lethal damage must clamp health to zero and defeat the actor.")
		return
	if health.apply_damage(10) != 0 or health.heal(10) != 0:
		_fail("Defeated actors must ignore damage and healing until reset.")
		return
	health.reset(125)
	if health.current_health != 125 or health.maximum_health != 125 or health.is_defeated:
		_fail("Reset must restore health and optionally update its maximum.")
		return

	print("GFHealthComponent tests passed.")
	quit(0)


func _fail(reason: String) -> void:
	push_error(reason)
	quit(1)
