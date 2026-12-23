extends Node3D
## Vehicles follow the line on the chord between their two bogie centres.
const SPEED := 8.05
var ride
var train := []
var wheels := []
var links := []
var rods := []
var extra_meshes := {}
var steel: ShaderMaterial
var ground: ShaderMaterial
var plume: ShaderMaterial
var changes := []
var orbit := Vector3(28.,12.,1.)
var heading := 0.

func build(owner_ride) -> void:
	ride=owner_ride
	var grain = preload("res://assets/frost.png")
	steel = ride.effect("stock")
	steel.set_shader_parameter("grain",grain)
	ground = steel.duplicate()
	ground.set_shader_parameter("ground",true)
	plume = ride.effect("steam",6)
	plume.set_shader_parameter("grain",grain)
	part(self,"Ground",0.,0.).material_override=ground
	for i in 5:
		var vehicle := Node3D.new()
		vehicle.name="Locomotive" if i==0 else "Saloon%d"%i
		add_child(vehicle)
		train.append(vehicle)
		part(vehicle,"Loco" if i==0 else "Coach",0.,0.)
		if i==0:
			for distance in [-1.47,.20,1.87]:
				wheels.append([part(vehicle,"Driver",distance,.854),.76])
			for side in ["LinkR","LinkL"]:
				links.append(part(vehicle,side,0.,0.))
			for side in ["GearR","GearL"]:
				rods.append(part(vehicle,side,0.,0.))
			steam(vehicle)
		if i==4:
			part(vehicle,"Tail",0.,0.)
		for distance in ([4.1,-4.05] if i==0 else [5.79,3.91,-3.91,-5.79]):
			wheels.append([part(vehicle,"Axle",distance,.529),.435])
	for group in ["Forest","Cutting"]:
		for original in ride.get_node(group).get_children():
			var mirror=MeshInstance3D.new()
			mirror.mesh=original.mesh
			var mat=original.material_override.duplicate()
			mat.set_shader_parameter("mirror_bank",true)
			mirror.material_override=mat
			mirror.extra_cull_margin=110.
			add_child(mirror)
	for path in ["Viaduct/Barrel_and_wings","Way/Wind_sculpted_snow","Way/Ballast","Way/Rolled_steel","Way/Sleepers_and_chairs"]:
		var node=ride.get_node(path)
		var mat=node.material_override.duplicate()
		mat.set_shader_parameter("outside",true)
		mat.set_shader_parameter("viaduct",path.begins_with("Viaduct"))
		mat.set_shader_parameter("old_rail",path.ends_with("Rolled_steel"))
		changes.append([node,node.material_override,mat])

func part(parent:Node3D, key:String, s:float, height:float)->MeshInstance3D:
	if not extra_meshes.has(key):
		extra_meshes[key]=load("res://stock/"+key+".res")
	var instance=MeshInstance3D.new()
	instance.name=key
	instance.mesh=extra_meshes[key]
	instance.material_override=steel
	parent.add_child(instance,true)
	instance.position=Vector3(0.,height,-s)
	return instance

func steam(parent:Node3D):
	var smoke=MultiMeshInstance3D.new()
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_custom_data=true
	batch.mesh=QuadMesh.new()
	batch.instance_count=45
	for j in batch.instance_count:
		batch.set_instance_transform(j,Transform3D.IDENTITY)
		batch.set_instance_custom_data(j,Color(j/45.,fmod(j*.618,1.),fmod(j*.283,1.),1.))
	smoke.multimesh=batch
	smoke.extra_cull_margin=30.
	smoke.material_override=plume
	parent.add_child(smoke)
	smoke.position=Vector3(0.,3.90,-4.)

func show_train(active:bool):
	visible=active
	for child in ride.coach.get_children():
		if child is MeshInstance3D:
			child.visible=not active
	for row in changes:
		row[0].material_override=row[2] if active else row[1]

func pose(s:float, t:float) -> void:
	var head=s+20.
	for i in train.size():
		var midpoint:float=s+[20.,7.,-7.,-21.,-35.][i]
		var span:=4.1 if i==0 else 4.85
		var front:float=ride.curve(midpoint+span)
		var rear:float=ride.curve(midpoint-span)
		var theta:=atan2(front-rear,span*2.)
		if i==0:
			heading=theta
		train[i].position=Vector3((front+rear)*.5-1.84,0.,-midpoint)
		train[i].rotation.y=-theta
	for wheel in wheels:
		wheel[0].rotation.x=-t*SPEED/wheel[1]
	for k in 2:
		var theta:=t*SPEED/.76+k*PI*.5
		links[k].position=Vector3(0.,.28*cos(theta),-.28*sin(theta))
		rods[k].position=links[k].position+Vector3(0.,.854,-.20)
		rods[k].rotation.x=asin((.884-rods[k].position.y)/2.18)
	for mat in [steel,ground]:
		mat.set_shader_parameter("head",head)
	for row in changes:
		row[2].set_shader_parameter("head",head)
	plume.set_shader_parameter("clock",t)
	position_camera()

func centre():
	orbit=Vector3(28.,12.,1.)

func zoom(factor:float):
	orbit.z=clampf(orbit.z*factor,.56,2.28)
	ride.compose()

func position_camera():
	var camera: Camera3D=ride.camera
	var screen:=get_viewport().get_visible_rect().size
	var aspect:=screen.x/screen.y
	var a:=deg_to_rad(orbit.x)
	var side:=absf(sin(a))
	var back:=smoothstep(.74,.99,-cos(a))
	var broad:=smoothstep(.55,.99,side)
	var tall:=1.-smoothstep(.46,.98,aspect)
	var lift:=deg_to_rad(clampf(orbit.y+back*15.+broad*6.,-4.,72.))
	var distance:float=(13.1+1.4*tall+2.5*broad)/sqrt(orbit.z)
	var target:Vector3=train[0].to_global(Vector3(0.,1.82,-1.3*smoothstep(-.2,1.,cos(a))))
	var radius:=minf(distance*cos(lift),7.48/maxf(side,.01))
	var yaw:=a+heading
	var span:=minf(radius,(32.15-target.z)/maxf(.0001,-cos(yaw)))
	var high:=smoothstep(0.,6.,radius-span)
	var height:float=max(1.82+distance*sin(lift),1.25+broad*2.1,1.25+back*4.6,1.25+high*9.8)
	camera.global_position=Vector3(target.x+span*sin(yaw),height,target.z-span*cos(yaw))
	camera.look_at(target)
	var horizontal:=deg_to_rad(42.+32.*broad+5.*high)
	var vertical:=deg_to_rad(41.+7.*broad)
	var fy:float=minf(1./tan(vertical*.5),aspect/tan(horizontal*.5))*sqrt(orbit.z)
	camera.fov=rad_to_deg(2.*atan(1./fy))
