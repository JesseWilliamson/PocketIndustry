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
	ride.score.stop()
	ride.set_process(false)
	await create_timer(.17).timeout
	ride.queue_free()
	await process_frame
	await process_frame
	quit(1 if failed else 0)
