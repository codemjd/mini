extends Node
class_name GFHealthComponent
## Reusable health, damage, healing and defeat state for any game actor.

signal health_changed(current_health: int, maximum_health: int)
signal damaged(amount: int, remaining_health: int)
signal healed(amount: int, remaining_health: int)
signal defeated

@export_range(1, 100000, 1) var maximum_health: int = 100
var current_health: int = 100
var is_defeated: bool = false


func _ready() -> void:
	maximum_health = maxi(1, maximum_health)
	current_health = maximum_health
	health_changed.emit(current_health, maximum_health)


## Applies damage and returns the actual amount applied.
func apply_damage(amount: int) -> int:
	if amount <= 0 or is_defeated:
		return 0
	var applied := mini(amount, current_health)
	current_health -= applied
	damaged.emit(applied, current_health)
	health_changed.emit(current_health, maximum_health)
	if current_health == 0:
		is_defeated = true
		defeated.emit()
	return applied


## Restores health and returns the actual amount restored.
func heal(amount: int) -> int:
	if amount <= 0 or is_defeated:
		return 0
	var restored := mini(amount, maximum_health - current_health)
	if restored <= 0:
		return 0
	current_health += restored
	healed.emit(restored, current_health)
	health_changed.emit(current_health, maximum_health)
	return restored


## Restores the component to full health. Optionally changes its maximum.
func reset(new_maximum_health: int = -1) -> void:
	if new_maximum_health > 0:
		maximum_health = new_maximum_health
	maximum_health = maxi(1, maximum_health)
	current_health = maximum_health
	is_defeated = false
	health_changed.emit(current_health, maximum_health)
