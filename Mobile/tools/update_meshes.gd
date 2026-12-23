## Rebuild existing named mesh resources from Blender. Run with the editor closed.
extends SceneTree

func _initialize() -> void:
	var flags := OS.get_cmdline_user_args()
	if flags.size() != 1:
		push_error("Pass the directory created by export_meshes.py after --")
		quit(1)
		return
	var directory := flags[0]
	var count := 0
	for name in DirAccess.get_files_at(directory):
		if name.get_extension() != "wpm":
			continue
		var dest := "res://meshes/" + name.get_basename() + ".res"
		if not FileAccess.file_exists(dest):
			push_warning("Skipped unknown assembly " + name)
			continue
		var f := FileAccess.open(directory.path_join(name), FileAccess.READ)
		if f == null or f.get_32() != 1:
			push_error("Could not read " + name)
			quit(1)
			return
		var n := f.get_32()
		var m := f.get_32()
		if n < 3 or m % 3 != 0 or m == 0 or f.get_length() != 12 + 36*n + 4*m:
			push_error("Invalid buffer sizes in " + name)
			quit(1)
			return
		var vert := PackedVector3Array()
		var colors := PackedColorArray()
		var uvs := PackedVector2Array()
		vert.resize(n)
		colors.resize(n)
		uvs.resize(n)
		var v := f.get_buffer(n*12).to_float32_array()
		var c := f.get_buffer(n*16).to_float32_array()
		var u := f.get_buffer(n*8).to_float32_array()
		for i in n:
			vert[i] = Vector3(v[i*3], v[i*3+1], v[i*3+2])
			colors[i] = Color(c[i*4], c[i*4+1], c[i*4+2])
			uvs[i] = Vector2(u[i*2], u[i*2+1])
		var data := []
		data.resize(Mesh.ARRAY_MAX)
		data[Mesh.ARRAY_VERTEX] = vert
		data[Mesh.ARRAY_COLOR] = colors
		data[Mesh.ARRAY_TEX_UV] = uvs
		data[Mesh.ARRAY_INDEX] = f.get_buffer(m*4).to_int32_array()
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, data)
		if not mesh.get_surface_count() or ResourceSaver.save(mesh, dest, ResourceSaver.FLAG_COMPRESS) != OK:
			push_error("Could not save " + dest)
			quit(1)
			return
		print("Updated ", dest)
		count += 1
	if count == 0:
		push_error("No matching assemblies in " + directory)
	quit(0 if count > 0 else 1)
