extends SceneTree
var ride
var ui
var failed := false
func _initialize() -> void:
	call_deferred("simulate")

func fire(p: Vector2, down: bool, idx:=0):
	var e=InputEventScreenTouch.new()
	e.position=p
	e.index=idx
	e.pressed=down
	ui._input(e)

func tap(p: Vector2):
	fire(p,true)
	fire(p,false)

func drag(from: Vector2,to: Vector2):
	fire(from,true)
	var ev=InputEventScreenDrag.new()
	ev.position=to
	ev.index=0
	ui._input(ev)
	fire(to,false)

func check(ok: bool, feature: String) -> void:
	if not ok:
		printerr("Failure: ",feature)
		failed = true
		return
	print("Verified ",feature)

func simulate():
	ride=load("res://WinterPass.tscn").instantiate()
	root.add_child(ride)
	await process_frame
	ui=ride.touch
	check(ride.rolling,"autoplay")
	tap(ui._button(2))
	check(not ride.rolling,"pause")
	tap(ui._button(3))
	check(is_equal_approx(ride.clock,12.533333) and not ride.rolling,"final bend")
	tap(ui._button(4))
	check(not ride.sound,"mute")
	tap(ui._button(4))
	check(ride.sound,"unmute")
	var y=ui.baseline-72
	drag(Vector2(85,y),Vector2(ui.size.x/2,y))
	check(abs(ride.clock-7.18)<.05 and not ride.rolling,"scrub in pause")
	drag(Vector2(260,300),Vector2(130,383))
	check(ride.offset.y>5.0 and abs(ride.offset.x)>1.0,"drag camera")
	ui.timer=2.
	tap(ui._button(1))
	check(ride.offset.is_zero_approx(),"centre")
	tap(ui._button(0))
	check(ride.clock==0. and ride.rolling,"restart")
	drag(Vector2(160,y),Vector2(ui.size.x*.65,y))
	check(ride.rolling and ride.clock>7.0,"scrub during ride")
	ride.clock=14.39
	ride._process(.05)
	check(ride.clock==0. and ride.rolling,"loop")
	ui.suspend()
	check(not ride.rolling,"background pause")
	tap(Vector2(150,240))
	check(ui.timer<1.,"hide controls")
	tap(Vector2(150,240))
	check(ui.timer>10.,"restore controls")
	var elapsed=ride.clock
	tap(ui.camera_button())
	check(ride.outside and ride.exterior.visible and not ride.rolling and ride.clock==elapsed,"switch to exterior during pause")
	check(ride.exterior.train.size()==5 and ride.exterior.wheels.size()==21 and not ride.get_node("Carriage/Rake").visible,"tank engine and four saloons")
	drag(Vector2(256,300),Vector2(128,343))
	check(ride.exterior.orbit.x>60.,"orbit drag")
	fire(Vector2(128,303),true,0)
	fire(Vector2(240,304),true,1)
	ui.motion(Vector2(342,304),1)
	fire(Vector2(342,304),false,1)
	fire(Vector2(128,303),false,0)
	check(ride.exterior.orbit.z>1.4 and ui.finger==-1 and ui.other==-1,"pinch to zoom")
	ui.timer=3.
	tap(ui._button(1))
	check(ride.exterior.orbit.is_equal_approx(Vector3(28.,12.,1.)),"reset exterior camera")
	var rolling_ok=true
	for frame in 432:
		ride.clock=frame/30.
		ride.compose()
		var train=ride.exterior
		if not ride.camera.global_transform.is_finite():
			rolling_ok=false
		for side in 2:
			var pin=train.rods[side].position
			var end=train.rods[side].transform*Vector3(0.,0.,-2.18)
			if absf(end.y-.884)>.0001 or absf(pin.distance_to(Vector3(0.,.854,-.2))-.28)>.0001:
				rolling_ok=false
		var center=ride.curve((ride.clock-ride.PASS_TIME)*ride.SPEED+20.)-1.84
		if absf(train.train[0].position.x-center)>.03:
			rolling_ok=false
	check(rolling_ok,"432 samples of track alignment, crankpins and crossheads")
	tap(ui.camera_button())
	check(not ride.outside and not ride.exterior.visible and ride.get_node("Carriage/Rake").visible and is_zero_approx(ride.camera.position.x) and is_zero_approx(ride.camera.position.z),"return to window")
	ride.score.stop()
	ride.set_process(false)
	await create_timer(.17).timeout
	ride.queue_free()
	await process_frame
	await process_frame
	quit(1 if failed else 0)
