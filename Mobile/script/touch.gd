extends Control
## One active finger at a time. Work in the viewport's logical coordinates.
var ride
var finger := -1
var origin := Vector2.ZERO
var previous := Vector2.ZERO
var action := -1
var moved := false
var resume_after_seek := false
var timer := 4.0
var hint := 4.0
var alpha := 1.0
var baseline := 900.0
var other:=-1
var second:=Vector2.ZERO
var spread:=0.
var camera_y:=84.
var gutter := 36.0
const WHITE := Color("f8fbff")
const MINT := Color("8ff9d4")

func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_place()
	resized.connect(_place)

func _place() -> void:
	var safe := DisplayServer.get_display_safe_area()
	var physical := DisplayServer.window_get_size()
	var bottom := 0.0
	if safe.has_area() and physical.y > 0 and OS.has_feature("ios"):
		bottom = maxf(0., (physical.y-safe.end.y)*size.y/physical.y)
	camera_y=69.
	if safe.has_area() and physical.y>0 and OS.has_feature("ios"):
		camera_y=maxf(camera_y,safe.position.y*size.y/physical.y+44.)
	baseline = size.y - maxf(77., bottom+54.)

func _process(dt: float) -> void:
	timer -= dt
	hint -= dt
	var visible_now: bool = timer > 0. or (finger >= 0 and action >= 0)
	var next := move_toward(alpha, 1.0 if visible_now else 0.0, dt*4.8)
	if next > 0. or alpha > 0.:
		alpha = next
		modulate.a = alpha
		queue_redraw()

func _button(i: int) -> Vector2:
	return Vector2(size.x * (0.116 + 0.192*i), baseline)

func _hit(p: Vector2) -> int:
	if alpha < 0.25:
		return -1
	if p.distance_to(camera_button())<44.:
		return 6
	if absf(p.y-baseline+72.) < 29.:
		return 5
	for i in 5:
		if _button(i).distance_to(p) < 42.:
			return i
	return -1

func camera_button()->Vector2:
	return Vector2(size.x-57.,camera_y)

func play(on: bool) -> void:
	ride.rolling = on
	ride.score.stream_paused = not on
	if on and ride.sound and not ride.score.playing and DisplayServer.get_name() != "headless":
		ride.score.play(ride.clock)
	if not on:
		timer = 36000.

func _scrub(p: Vector2) -> void:
	ride.clock = clampf((p.x-gutter)/(size.x-2.*gutter),0.,1.)*(ride.DURATION-0.034)
	ride.offset = Vector2.ZERO
	ride.compose()

func _sync_music() -> void:
	if ride.sound and DisplayServer.get_name() != "headless":
		ride.score.stream_paused = false
		ride.score.play(ride.clock)
		ride.score.stream_paused = not ride.rolling

func press(p: Vector2, id: int) -> void:
	if finger!=-1:
		if ride.outside and action==-1 and other==-1 and id!=finger:
			other=id
			second=p
			moved=true
			spread=maxf(previous.distance_to(second),2.)
		return
	finger = id
	origin = p
	previous = p
	moved = false
	action = _hit(p)
	hint = 0.
	if action == 5:
		resume_after_seek = ride.rolling
		play(false)
		_scrub(p)

func motion(p: Vector2, id: int) -> void:
	if other!=-1:
		if id==other:
			second=p
		elif id==finger:
			previous=p
		else:
			return
		var separation=maxf(previous.distance_to(second),2.)
		ride.exterior.zoom(separation/spread)
		spread=separation
		timer=0.
		return
	if finger != id:
		return
	if p.distance_to(origin) > 7.:
		moved = true
	if action == 5:
		_scrub(p)
	elif action == -1 and moved:
		ride.look_by(p-previous)
		timer = 0.
	if moved:
		previous = p

func release(p: Vector2, id: int, cancelled := false) -> void:
	if other!=-1 and (id==finger or id==other):
		if id==finger:
			finger=other
			previous=second
		other=-1
		return
	if finger != id:
		return
	finger = -1
	if action == 5:
		if not cancelled:
			_scrub(p)
		play(resume_after_seek and not cancelled)
		_sync_music()
	elif not cancelled and action == -1:
		if not moved:
			timer = 0. if timer > 0. else (3.4 if ride.rolling else 36000.)
		action = -1
		return
	elif not cancelled and action == _hit(p):
		match action:
			0:
				ride.restart()
			1:
				ride.centre()
			6:
				ride.toggle_camera()
			2:
				play(not ride.rolling)
			3:
				ride.clock = 12.533333
				ride.offset = Vector2.ZERO
				_sync_music()
			4:
				ride.sound = not ride.sound
				ride.score.volume_db = 0 if ride.sound else -80
				if ride.sound:
					_sync_music()
				else:
					ride.score.stop()
	timer = 2.9 if ride.rolling else 36000.
	action = -1
	ride.compose()

func suspend() -> void:
	other=-1
	finger = -1
	action = -1
	play(false)
	hint = 0.

func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and ride.outside and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
		ride.exterior.zoom(1.11 if event.button_index==MOUSE_BUTTON_WHEEL_UP else .9)
	elif event is InputEventScreenTouch:
		if event.pressed:
			press(event.position,event.index)
		else:
			release(event.position,event.index,event.canceled)
	elif event is InputEventScreenDrag:
		motion(event.position,event.index)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			press(event.position,100)
		else:
			release(event.position,100)
	elif event is InputEventMouseMotion and finger == 100:
		motion(event.position,100)
	else:
		return
	get_viewport().set_input_as_handled()

func _poly(at: Vector2, points: Array, colour: Color) -> void:
	var polygon := PackedVector2Array()
	for xy in points:
		polygon.append(at+xy)
	draw_colored_polygon(polygon, colour)

func _draw() -> void:
	var lens:=camera_button()
	var colour:=MINT if ride.outside else WHITE
	draw_circle(lens,30.,Color(.018,.037,.051,.71),true,-1,true)
	var outline:=PackedVector2Array()
	for point in [Vector2(-15,-9),Vector2(-7,-9),Vector2(-4,-13),Vector2(4,-13),Vector2(7,-9),Vector2(15,-9),Vector2(15,11),Vector2(-15,11),Vector2(-15,-9)]:
		outline.append(lens+point)
	draw_polyline(outline,colour,2.4,true)
	draw_circle(lens,6.3,colour,false,2.4,true)
	var width := size.x
	var y := baseline-72.
	var shadow := Color(.012,.038,.06,.82)
	var clear := Color(.012,.038,.06,0.)
	draw_polygon(PackedVector2Array([Vector2(0,y-140),Vector2(width,y-140),Vector2(width,size.y),Vector2(0,size.y)]),PackedColorArray([clear,clear,shadow,shadow]))
	var left := Vector2(gutter,y)
	var right := Vector2(width-gutter,y)
	var end := left.lerp(right,ride.clock/ride.DURATION)
	draw_line(left,right,Color(1,1,1,.38),3.,true)
	draw_line(left,end,MINT,4.,true)
	draw_circle(end,9. if action == 5 else 6.,WHITE,true,-1,true)
	var p := _button(2)
	draw_circle(p,34.,WHITE,true,-1,true)
	var ink := Color("132630")
	if ride.rolling:
		for x in [-10,4]:
			draw_rect(Rect2(p.x+x,p.y-12,6,24),ink)
	else:
		_poly(p,[Vector2(-8,-14),Vector2(14,0),Vector2(-8,14)],ink)
	p = _button(0)
	draw_arc(p,14.,-PI*.92,PI*.69,45,WHITE,3.,true)
	_poly(p,[Vector2(-18,-14),Vector2(-18,0),Vector2(-5,-4)],WHITE)
	p = _button(1)
	draw_circle(p,12.,WHITE,false,2.6,true)
	for v in [Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
		draw_line(p+v*8.,p+v*18.,WHITE,2.6,true)
	draw_circle(p,2.8,MINT,true,-1,true)
	p = _button(3)
	_poly(p,[Vector2(-12,-13),Vector2(7,0),Vector2(-12,13)],WHITE)
	draw_line(p+Vector2(11,-13),p+Vector2(11,13),WHITE,3.5,true)
	p = _button(4)
	_poly(p,[Vector2(-16,-6),Vector2(-9,-6),Vector2(0,-14),Vector2(0,14),Vector2(-9,6),Vector2(-16,6)],WHITE)
	if ride.sound:
		for r in [8.,15.]:
			draw_arc(p,r,-.82,.82,22,WHITE,2.7,true)
	else:
		for k in [-1.,1.]:
			draw_line(p+Vector2(5,6*k),p+Vector2(17,-6*k),WHITE,2.6,true)
	if hint > 0. or action == 5:
		var label := ("Drag to orbit · Pinch to zoom" if ride.outside else "Drag to look around") if action != 5 else "%.1f s" % ride.clock
		draw_string(ThemeDB.fallback_font,Vector2(0,y-32),label,HORIZONTAL_ALIGNMENT_CENTER,width,20,WHITE)
