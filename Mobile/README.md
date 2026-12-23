# Winter Pass mobile

A 14.4-second moving train shot in Godot 4.8, with modelling in Blender 4.3.2. The phone edition adapts the original portrait composition to the display. The scene begins at the cut from the grey model to the finished landscape, about 3.43 seconds into the supplied video.

## Play

Open `project.godot` in Godot 4.8, wait for texture import and press **F5**. Tap to reveal the controls and drag to look around. See the top-level README for the mobile build. Keep the Compatibility renderer selected. The camera, exposure, weather, lens effects and audio start together when the scene runs. The editor starts near the signal for inspection.

| Input | Action |
| --- | --- |
| Camera icon or C | Switch between the original window and the exterior camera |
| Drag outside | Orbit the locomotive |
| Pinch or scroll outside | Zoom |
| End | Jump to the final forward view |
| Space | Pause or resume |
| Left / Right | Seek by half a second |
| Left drag | Adjust the view from the window |
| Home | Restore the tracked view |
| R | Restart |
| M | Toggle music |
| F | Toggle full screen |
| Esc | Exit |

The root node exposes snowfall, droplets, exposure duration, looping and sound. Play the scene to see these settings. The arrival at the bridge and the closing bend are different positions along the line, so looping cuts back to the opening.

## What is in the scene

The shot travels through a modelled rail cutting. The bridge, rails, sleepers, waiting room, platform, signal heads, poles, forest, slope and exposed granite are separate assemblies. The track bed uses displaced geometry plus a shader for exposed gravel and snow. The fir boughs use crossed textured strips. The weather volume moves in world space. Depth determines the blur of passing scenery. The final canvas pass adds refractive drops.

In the window view, the near sides of the train use two cropped textures from the supplied footage mapped onto shaped meshes. The scene is intended for the window camera. The exterior camera hides these close-ups and uses the complete train in [No427.blend](../models/No427.blend). The locomotive and coaches have full exteriors and moving running gear. Interiors are not modelled for exploration. The soundtrack is taken from the same upload. The video file and its floating label are absent from the project. The track, trees, snow, camera path and weather are reconstructed, with some visible differences from the reference.

## Edit the train

Open [No427.blend](../models/No427.blend) in Blender 4.3.2. Scrub frames 1–432 to see the locomotive, the four coaches, the wheels and rods. Switch to Material Preview for the bodywork. The ten shared meshes include the extension to the snow and track. The scenery, steam and weather render in the game engines.

To update the models, keep the object-local origins, prototype names, five material slots and the point colour attribute named `Pigment`. The wheel and rod animation in each engine is procedural. Export from the repository root with the Godot editor closed.

```sh
blender -b models/No427.blend --python-exit-code 1 -P models/export_train.py -- /tmp/winter-train.json.gz
python3 models/pack_train.py /tmp/winter-train.json.gz Web/train.bin
godot --headless --path Mobile --script tools/import_stock.gd -- /tmp/winter-train.json.gz
godot --headless --path Mobile --script tools/check_touch.gd
node tools/check-browser.mjs
```

## Edit the landscape in Blender

From the repository root run `python3 models/assemble.py` and open the resulting `WinterPass.blend` in Blender. Its three painted texture atlases are packed. Use the active camera and Material Preview to inspect the meshes. Frame 172 is the green signal. The camera path and train movement are keyed at 30 fps. Blender shows the geometry and base pigments. The final sky, fog, moving snow, motion blur, lens, light bloom and audio run in Godot.

To change the route, edit `script/ride.gd` and the 30 Hz camera samples in `script/trajectory.gd`. Shader files are under `shaders/`. The material selector in `winter.gdshader` uses 0 for metal and wood, 1 for snow, 2 for ballast, 3 and 4 for near coaches, 5 for long coaches, 6 for masonry, 7 for lamps, 8 for fir boughs, 9 for bark and 10 for granite.

### Transfer geometry edits

The included tools update existing mesh resources. Back up your changes and close the editor before replacing a mesh. Preserve the collection and object names, the point colour attribute `Pigment`, the `winter_surface` property and the existing UV seams. Keep seams split into separate vertices. The tool exports the mesh, local transforms and modifiers. Materials, camera keyframes and animation remain under Godot control. New objects need their own import and placement.

From the extracted project folder, with both applications on your path, place the blend file in the parent folder and run these commands. Use an empty intermediate directory for each export. The mobile version resamples Wind_sculpted_snow and Platform_drift. Replacing both from Blender restores their desktop density. This example replaces just the waiting room.

```sh
blender --background ../WinterPass.blend --python-exit-code 1 --python tools/export_meshes.py -- ../room-edit Waiting_room
godot --headless --path . --script tools/update_meshes.gd -- ../room-edit
```

Omit the final object name from the Blender command to export all 42 assemblies. Use the same directory for the second command. Reopen Godot to inspect the result.

### Capture

Set `PASS_EXTERIOR=1` to capture the train from outside. Optional `PASS_ANGLE` and `PASS_ELEVATION` use degrees, and `PASS_ZOOM` defaults to 1. For a deterministic PNG sequence on a desktop with a graphics display, set `WINTER_PASS_OUTPUT` to an existing absolute directory. Optionally set `WINTER_PASS_FRAMES` to a range or comma-separated list of shot numbers. Numbering starts at 103 to match the source timeline and ends at 534. The final tracked pose holds briefly while the snow continues.

```sh
mkdir -p ../frames
WINTER_PASS_OUTPUT="$(cd ../frames && pwd)" WINTER_PASS_FRAMES=103-534 godot --path . --disable-vsync
ffmpeg -framerate 30 -start_number 103 -i ../frames/%04d.png -i assets/score.ogg -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -b:a 192k -t 14.4 -movflags +faststart ../WinterPass.mp4
```
