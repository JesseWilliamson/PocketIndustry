# PocketIndustry

## Winter Pass

A 14.4-second train ride through a snowy rail cutting. Look out of a carriage window as the train passes under a stone viaduct, crosses a signal and leaves the station. The scene runs in real time with a tracked camera, falling snow, refractive drops on the glass and depth-based motion blur.

![No. 427 passing under the stone viaduct](docs/exterior.jpg)

## Switch cameras

Tap **Exterior** in the browser, the camera icon on iPhone, or **C** on a keyboard. Drag to orbit the engine, pinch or scroll to zoom, and tap the crosshair to reset the camera. Switch back at any time to resume the original view from the window. Pause and scrub to inspect the wheels and rods.

The [Blender train](models/No427.blend) has a fictional 2-6-2 tank locomotive and four burgundy saloons. Each vehicle follows the rail curve independently. The wheelsets turn with distance, with the two cranks a quarter turn apart. The connecting rods stay on the piston guides during play, seeking and looping.

## Browser

The [Web folder](Web) contains a standalone version of the ride. Serve this folder directly over HTTPS, or run a local preview from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory Web
```

Open [localhost](http://127.0.0.1:8000/), tap **Start ride**, then drag to look around. Tap to show the controls. **Final bend** jumps to the closing view. On a phone, use the HTTPS site and hold the phone upright for the original framing.

The custom renderer uses WebGPU and WGSL. It draws the track and forest with a depth buffer, adds motion blur and falling snow, then applies refraction to the window. The browser rebuilds the trees, rocks and frost from compact data. WebGL 2 and low-resolution software rendering load only on devices that need them. No build system, Godot runtime or external libraries are required.

The WebGPU start screen uses about 664 KB of assets. The soundtrack adds 293 KB on play. The first switch to the exterior adds 98 KB for the train, track extension and orbit controls. All 25 files including the fallback renderers total 1,092,654 bytes. Network transfer varies with compression, browser caching and icon requests. Run `node tools/check-browser.mjs` with Node 24 to verify the geometry, camera tracks, texture generator and package size.

## Godot

Import [Mobile/project.godot](Mobile/project.godot) in Godot 4.8 and press **F5**. Keep the Compatibility renderer. The ride starts automatically and loops. The portrait viewport adapts to the device height and targets 30 fps.

Tap the scene to reveal or hide the controls. Drag to look around and scrub the timeline to seek. From left to right the controls restart, centre the camera, pause or play, jump to the final bend and toggle music. Press play to resume after switching apps.

On desktop, drag with the left mouse button. Space pauses the ride. R restarts it, Home centres the view, End jumps to the bend, M toggles music and the arrow keys seek half a second.

## iPhone

The [GitHub workflow](.github/workflows/iphone.yml) runs on a standard macOS runner. Updates to the game or build files on main create an unsigned archive and verify its game pack and device architecture. It tests the source and the exported pack. It does not publish a release or retain an installable file. Only the repository owner can opt into an [internal TestFlight upload](docs/TestFlight.md) from main.

For a local build on a Mac with Xcode, install the matching Godot 4.8 editor and iOS export templates. From this folder run the following.

```sh
export GODOT=/Applications/Godot.app/Contents/MacOS/Godot
bash ci/pack.sh
python3 Native/restore.py "$HOME/Library/Application Support/Godot/export_templates/4.8.stable/ios.zip"
open Native/WinterPass.xcodeproj
```

Select the iPhone and your own signing team in Xcode. If you fork this project, register your own bundle ID and update it in both the Xcode target and the Godot export preset. Use the archive script only for an unsigned device build.

## Edit the scene

Open [No427.blend](models/No427.blend) directly to edit the train. See [the export steps](Mobile/README.md#edit-the-train) to update both versions.

Run `python3 models/assemble.py` once to recreate `WinterPass.blend` from the [model parts](models). The script checks the SHA-256 digest and preserves existing edits. You can skip this for Godot and iPhone builds.

- The Blender file has the 42 full-detail assemblies, packed textures and animated camera. Use Material Preview to inspect the geometry.
- [Mobile](Mobile) has the lighter meshes, controls, camera motion and shaders. See the [editing notes](Mobile/README.md) for Blender transfers.
- [Native](Native) has the iPhone target, storyboard, icon catalog, export scripts and privacy manifest. Godot libraries and the game pack are restored during the build.
- [ci](ci) contains the build checks and checksums of the Godot release downloads.

The original window view retains its close-up surfaces for framing. The exterior view replaces them with fully modelled vehicles. The interiors are not walkable. Two carriage textures and the short soundtrack are adapted from the supplied reference clip. The full reference video is excluded. Godot and third-party engine notices are in [Native/Notices.txt](Native/Notices.txt).
