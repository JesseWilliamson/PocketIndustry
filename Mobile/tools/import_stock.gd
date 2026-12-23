## Import the gzip scene written by models/export_train.py. Close the editor first.
extends SceneTree
func _initialize():
	var src := OS.get_cmdline_user_args()[0]
	var bytes := FileAccess.get_file_as_bytes(src).decompress_dynamic(128*1024*1024,FileAccess.COMPRESSION_GZIP)
	var parts = JSON.parse_string(bytes.get_string_from_utf8())
	for part in parts:
		var p := PackedVector3Array()
		var col := PackedColorArray()
		var uv := PackedVector2Array()
		var a: Array = part.v
		for j in range(0,a.size(),7):
			p.append(Vector3(a[j],a[j+1],a[j+2])*.001)
			col.append(Color8(a[j+3],a[j+4],a[j+5]))
			uv.append(Vector2(a[j+6],0.))
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = p
		arrays[Mesh.ARRAY_COLOR] = col
		arrays[Mesh.ARRAY_TEX_UV] = uv
		arrays[Mesh.ARRAY_INDEX] = PackedInt32Array(part.f)
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		if mesh.get_surface_count()!=1 or ResourceSaver.save(mesh, "res://stock/"+part.name+".res", ResourceSaver.FLAG_COMPRESS)!=OK:
			printerr("Failed to save ", part.name)
			quit(1)
			return
		print("Wrote ",part.name)
	quit(0 if parts.size()==10 else 1)
