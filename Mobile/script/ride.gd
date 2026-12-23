extends Node3D

const Track = preload("res://script/trajectory.gd")
const DURATION := 14.4
const SPEED := 8.05
const PASS_TIME := (292.15 - 103.0) / 30.0
@onready var coach: Node3D = $Carriage
@onready var camera: Camera3D = $Carriage/Window
@onready var score: AudioStreamPlayer = $Score

@export var loop := true
@export var sound := true
var clock := 0.0
var rolling := true
var capture: Array = []
var target_dir := ""
var offset := Vector2.ZERO
@export_range(0.0, 2.0) var snowfall := 1.37
@export_range(0.0, 1.5) var droplets := 0.76
@export_range(0.0, 0.04, 0.001) var exposure_seconds := 0.012
var shutter: ShaderMaterial
var lens: ShaderMaterial
var snow: ShaderMaterial
var touch
var outside := false
var exterior
var waiting_for_draw := true

func _ready() -> void:
	get_tree().auto_accept_quit = false
	setup_optics()
	if OS.get_environment("PASS_EXTERIOR")=="1":
		toggle_camera()
		exterior.orbit.x=float(OS.get_environment("PASS_ANGLE")) if OS.has_environment("PASS_ANGLE") else 28.
		exterior.orbit.y=float(OS.get_environment("PASS_ELEVATION")) if OS.has_environment("PASS_ELEVATION") else 12.
		exterior.orbit.z=float(OS.get_environment("PASS_ZOOM")) if OS.has_environment("PASS_ZOOM") else 1.
	target_dir = OS.get_environment("WINTER_PASS_OUTPUT")
	if target_dir != "":
		var frames = OS.get_environment("WINTER_PASS_FRAMES")
		if frames.is_empty():
			frames = "103-534"
		if "-" in frames:
			var ends = frames.split("-")
			capture = range(int(ends[0]), int(ends[1])+1)
		else:
			for s in frames.split(","):
					capture.append(int(s))
		rolling = false
		clock = (capture.front()-103)/30.0
	elif sound and DisplayServer.get_name() != "headless":
		score.play()
	compose()
	if target_dir.is_empty() or OS.get_environment("PASS_SHOW_UI") == "1":
		var layer := CanvasLayer.new()
		add_child(layer)
		touch = preload("res://script/touch.gd").new()
		touch.ride = self
		layer.add_child(touch)

## Horizontal rail displacement as a function of distance along the line.
func curve(s: float) -> float:
	return 0.001175*pow(maxf(0.0, s-42.0), 2.0)-0.00036*pow(minf(0.0, s+19.0), 2.0)

## The frame table follows the camera pan. The train itself stays tangent to the line.
func compose() -> void:
	var s = (clock-PASS_TIME)*SPEED
	var phase = clampf(clock*30.0, 0.0, Track.KEYS.size()-1.001)
	var i = int(phase)
	var angle: Vector3 = Track.KEYS[i].lerp(Track.KEYS[i+1], phase-i)
	offset.x = clampf(offset.x, angle.x-168.0, angle.x-10.6)
	var view_size := get_viewport().get_visible_rect().size
	var tall := clampf((view_size.y/view_size.x-1.78)/0.38, 0., 1.)
	camera.fov = 90.+tall*4.
	angle.x -= 1.22*tall*cos(deg_to_rad(angle.x))
	var heading = atan((curve(s+0.1)-curve(s-0.1))*5.0)
	coach.position = Vector3(curve(s), 0.0, -s)
	coach.rotation.y = -heading
	if outside:
		exterior.pose(s,clock)
		adjust_optics(exterior.heading,0.)
		return
	camera.position=Vector3.ZERO
	camera.rotation_degrees = Vector3(-angle.y+offset.y+0.057*sin(21.3*clock), -angle.x+offset.x+0.041*sin(19.1*clock), -angle.z+0.043*sin(14.9*clock))
	camera.position.y = 2.69+0.005*sin(35.0*clock)+0.003*sin(15.7*clock)
	adjust_optics(heading, deg_to_rad(Track.KEYS[i+1].x-Track.KEYS[i].x)*30.0)

func _process(delta: float) -> void:
	if not capture.is_empty():
		if waiting_for_draw:
			waiting_for_draw = false
			return
		# The viewport still contains the preceding composition here.
		var image = get_viewport().get_texture().get_image()
		var frame = capture.pop_front()
		if image.save_png(target_dir+"/%04d.png"%frame)!=OK:
			push_error("Could not save frame %s" % frame)
			get_tree().quit(1)
			return
		if capture.is_empty():
			get_tree().quit()
			return
		clock = (capture.front()-103)/30.0
	elif rolling:
		clock += delta
		if clock >= DURATION:
			if loop:
				restart()
			else:
				rolling = false
	compose()

func restart() -> void:
	clock = 0.0
	offset = Vector2.ZERO
	rolling = true
	if sound and DisplayServer.get_name() != "headless":
		score.stream_paused = false
		score.play()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED and is_instance_valid(touch):
		touch.suspend()
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		close_scene()

func close_scene() -> void:
	set_process(false)
	set_process_unhandled_input(false)
	score.stop()
	await get_tree().create_timer(0.09).timeout
	get_tree().quit()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_C:
				toggle_camera()
			KEY_R:
				restart()
			KEY_SPACE:
				rolling = not rolling
				score.stream_paused = not rolling
			KEY_M:
				sound = not sound
				score.volume_db = 0 if sound else -80
				if sound and not score.playing:
					score.play(clock)
			KEY_ESCAPE:
				close_scene()
			KEY_F:
				var w = get_window()
				w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
			KEY_LEFT, KEY_RIGHT:
				clock = clampf(clock+(0.5 if event.keycode == KEY_RIGHT else -0.5), 0.0, DURATION-0.03)
				if sound:
					score.seek(clock)
			KEY_END:
				offset = Vector2.ZERO
				clock = (479.0-103.0)/30.0
				if sound:
					score.seek(clock)
			KEY_HOME:
				centre()

func centre():
	offset=Vector2.ZERO
	if outside:
		exterior.centre()
	compose()

func toggle_camera():
	if not exterior:
		exterior=preload("res://script/exterior.gd").new()
		exterior.name="Railway"
		add_child(exterior)
		exterior.build(self)
	outside=not outside
	exterior.show_train(outside)
	if touch:
		touch.timer=3.
		touch.hint=3.
	compose()

func look_by(movement: Vector2) -> void:
	if outside:
		var viewport_size:=get_viewport().get_visible_rect().size
		exterior.orbit.x=fmod(exterior.orbit.x+235.*movement.x/viewport_size.x,360.)
		exterior.orbit.y=clampf(exterior.orbit.y+108.*movement.y/viewport_size.y,-4.,71.)
		compose()
		return
	var base: float = Track.KEYS[clampi(int(clock*30.0), 0, Track.KEYS.size()-1)].x
	offset.x = clampf(offset.x+movement.x*0.127, maxf(-82.0, base-168.0), minf(82.0, base-10.6))
	offset.y = clampf(offset.y+movement.y*0.115, -17.0, 18.0)
	compose()

func effect(path: String, order: int = 0) -> ShaderMaterial:
	var material = ShaderMaterial.new()
	material.shader = load("res://shaders/"+path+".gdshader")
	material.render_priority = order
	return material

## Draw an opaque scene, a depth-aware exposure pass, the snow volume, then the wet glass.
func setup_optics() -> void:
	shutter = effect("shutter", -90)
	var pass_mesh = MeshInstance3D.new()
	pass_mesh.name = "Exposure"
	var film = QuadMesh.new()
	film.size = Vector2(2.0, 2.0)
	pass_mesh.mesh = film
	pass_mesh.material_override = shutter
	pass_mesh.extra_cull_margin = 100.0
	camera.add_child(pass_mesh)
	snow = effect("flurry", 12)
	var motes = MultiMeshInstance3D.new()
	motes.name = "Flurries"
	var pool = MultiMesh.new()
	pool.transform_format = MultiMesh.TRANSFORM_3D
	pool.use_custom_data = true
	pool.mesh = QuadMesh.new()
	pool.instance_count = 13400
	var rng = RandomNumberGenerator.new()
	rng.seed = 197235
	for i in pool.instance_count:
		pool.set_instance_transform(i, Transform3D.IDENTITY)
		pool.set_instance_custom_data(i, Color(rng.randf(), rng.randf(), rng.randf(), rng.randf()))
	motes.multimesh = pool
	motes.material_override = snow
	motes.extra_cull_margin = 100.0
	camera.add_child(motes)
	lens = effect("lens")
	var glass = ColorRect.new()
	glass.name = "Lens"
	glass.mouse_filter = Control.MOUSE_FILTER_IGNORE
	glass.material = lens
	add_child(glass)
	glass.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func adjust_optics(heading: float, rate: float) -> void:
	for mat in [shutter, snow]:
		mat.set_shader_parameter("heading", heading)
		mat.set_shader_parameter("sweep", rate)
	for mat in [snow, lens]:
		mat.set_shader_parameter("clock", clock)
	snow.set_shader_parameter("intensity", snowfall)
	lens.set_shader_parameter("wetness", .0 if outside else droplets)
	shutter.set_shader_parameter("duration", .0015 if outside else exposure_seconds)
	shutter.set_shader_parameter("outside",outside)
	if outside:
		var engine:Node3D=exterior.train[0]
		var front=engine.to_local(camera.global_position).z < -5.21
		var point=engine.to_global(Vector3(0.,3.305,-5.26))
		var dist=camera.global_position.distance_to(point)
		shutter.set_shader_parameter("range_to_signal",-1.)
		shutter.set_shader_parameter("range_to_hut",dist if front and not camera.is_position_behind(point) else -1.)
		shutter.set_shader_parameter("porch",camera.unproject_position(point)/get_viewport().get_visible_rect().size)
		return
	var lamp = Vector3(0.6, 4.28, 0.232)
	var porch = Vector3(9.39, 3.31, -28.06)
	var screen = get_viewport().get_visible_rect().size
	for source in [lamp, porch]:
		var signal_head = source == lamp
		var dist = camera.global_position.distance_to(source)
		var pos = camera.unproject_position(source)/screen
		var active = not camera.is_position_behind(source) and camera.global_position.z>source.z and dist<(65.0 if signal_head else 50.0)
		shutter.set_shader_parameter("lamp" if signal_head else "porch", pos)
		shutter.set_shader_parameter("range_to_signal" if signal_head else "range_to_hut", dist if active else -1.0)
