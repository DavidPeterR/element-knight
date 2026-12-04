extends Node2D
## First screen. Browsers block audio until a user gesture, so this is also
## where the web build's first tap/click/key happens before anything else runs.

@onready var _tap_label: Label = $CanvasLayer/TapLabel

var _started := false


func _unhandled_input(event: InputEvent) -> void:
	if _started:
		return
	var is_start_gesture: bool = (
		(event is InputEventScreenTouch and event.pressed)
		or (event is InputEventMouseButton and event.pressed)
		or (event is InputEventKey and event.pressed)
	)
	if is_start_gesture:
		_start()


func _start() -> void:
	_started = true
	_tap_label.visible = false
