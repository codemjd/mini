extends SceneTree

const HealthComponent = preload("res://scripts/components/health_component.gd")
const Projectile = preload("res://scripts/components/projectile.gd")


func _initialize() -> void:
    var owner := Node2D.new()
    var target := CharacterBody2D.new()
    var health = HealthComponent.new()
    health.name = "Health"
    health.maximum_health = 100
    target.add_child(health)
    root.add_child(owner)
    root.add_child(target)
    await process_frame

    var projectile = Projectile.new()
    projectile.speed = 400.0
    projectile.damage = 25
    projectile.launch(Vector2(10, 20), Vector2(3, 4), owner)

    if not projectile.get_travel_velocity().is_equal_approx(Vector2(240, 320)):
        _fail("Projectile direction must be normalized and multiplied by speed.")
        return
    if projectile.apply_hit(owner) != 0:
        _fail("Projectile must ignore its owner.")
        return
    if projectile.apply_hit(target) != 25 or health.current_health != 75:
        _fail("Projectile must apply configured damage to a target Health component.")
        return

    print("GFProjectile tests passed.")
    quit(0)


func _fail(reason: String) -> void:
    push_error(reason)
    quit(1)
