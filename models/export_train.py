"""Export edited No427.blend prototypes. Arguments after -- give an output filename."""
import gzip
import json
import sys
from pathlib import Path

import bpy

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
parts = []
prototypes = ("Driver", "Axle", "LinkL", "LinkR", "GearL", "GearR", "Loco", "Coach", "Tail", "Ground")
scene = bpy.context.evaluated_depsgraph_get()
for name in prototypes:
    obj = next(obj for obj in bpy.context.scene.objects if obj.get("prototype") == name)
    evaluated = obj.evaluated_get(scene)
    mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=scene)
    mesh.calc_loop_triangles()
    pigment = mesh.color_attributes["Pigment"]
    if pigment.domain != 'POINT':
        raise ValueError(f"{name} needs a per-vertex Pigment attribute")
    if len(mesh.materials) != 5:
        raise ValueError(f"{name} must retain its five material slots")
    vertices, indices = [], []
    lookup = {}
    # The engine animates in object-local coordinates. Preserve seams where
    # two triangles share a vertex but use different material slots.
    for tri in mesh.loop_triangles:
        for i in tri.vertices:
            pair = (i, tri.material_index)
            if pair not in lookup:
                lookup[pair] = len(lookup)
                x, y, z = mesh.vertices[i].co
                vertices.extend(round(q * 1000) for q in (x, z, -y))
                vertices.extend(round(q * 255) for q in pigment.data[i].color_srgb[:3])
                vertices.append(tri.material_index)
            indices.append(lookup[pair])
    order = sorted(lookup)
    remap = {lookup[pair]: idx for idx, pair in enumerate(order)}
    ordered = [k for pair in order for k in vertices[lookup[pair]*7:lookup[pair]*7+7]]
    parts.append(dict(name=name, v=ordered, f=[remap[i] for i in indices]))
    evaluated.to_mesh_clear()
    print(name, len(lookup), "vertices,", len(indices)//3, "triangles")
out.write_bytes(gzip.compress(json.dumps(parts, separators=(",", ":")).encode(), mtime=0))
