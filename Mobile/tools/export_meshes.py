"""Export the existing Winter Pass Blender assemblies for the Godot project."""
from pathlib import Path
import struct
import sys

import bpy
import numpy as np


def collect(obj):
    """Keep the animated coach transform in Godot. Bake each local mesh transform."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=depsgraph)
    mesh.transform(evaluated.matrix_local)
    mesh.calc_loop_triangles()
    n = len(mesh.vertices)
    positions = np.empty(3 * n, dtype="<f4")
    mesh.vertices.foreach_get("co", positions)
    positions = positions.reshape(-1, 3)[:, [0, 2, 1]]
    positions[:, 2] *= -1

    colors = np.empty(4 * n, dtype="<f4")
    mesh.color_attributes["Pigment"].data.foreach_get("color_srgb", colors)
    indices = np.empty(3 * len(mesh.loop_triangles), dtype="<i4")
    mesh.loop_triangles.foreach_get("vertices", indices)

    # The carriage and spruce atlases have split vertices at their seams.
    uv = np.zeros((n, 2), dtype="<f4")
    if mesh.uv_layers.get("Atlas"):
        loops = np.empty(len(mesh.loops), dtype="<i4")
        mesh.loops.foreach_get("vertex_index", loops)
        coords = np.empty(2 * len(loops), dtype="<f4")
        mesh.uv_layers["Atlas"].data.foreach_get("uv", coords)
        uv[loops] = coords.reshape(-1, 2)
        uv[:, 1] = 1.0 - uv[:, 1]
    elif obj["winter_surface"] in (1, 2):
        s = -positions[:, 2]
        curve = 0.001175 * np.maximum(s - 42, 0)**2 - 0.00036 * np.minimum(s + 19, 0)**2
        uv[:, 0] = positions[:, 0] - curve
        uv[:, 1] = s

    evaluated.to_mesh_clear()
    return positions, colors, uv, indices


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    directory = Path(args[0]).resolve()
    directory.mkdir(exist_ok=True, parents=True)
    match = set(args[1:])
    count = 0
    for obj in bpy.context.scene.objects:
        if obj.type != 'MESH' or "winter_surface" not in obj:
            continue
        if match and obj.name not in match:
            continue
        key = obj.users_collection[0].name + "--" + obj.name
        if not key.replace("--", "").replace("_", "").isalnum():
            raise ValueError(f"Unexpected assembly name {key!r}")
        parts = collect(obj)
        with (directory / (key + ".wpm")).open("wb") as handle:
            handle.write(struct.pack("<3I", 1, len(parts[0]), len(parts[-1])))
            for data in parts:
                data.tofile(handle)
        count += 1
        print("Exported", key)
    if count == 0:
        raise ValueError("No matching Winter Pass assemblies were found")
    print(f"{count} assemblies written to {directory}")


if __name__ == "__main__":
    main()
