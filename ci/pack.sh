#!/usr/bin/env bash
# Export the current checkout, keeping the native Xcode project under source control.
set -euo pipefail
cd "$(dirname "$0")/.."
here="$PWD"
godot="${GODOT:-godot}"
"$godot" --version | grep -F "4.8.stable"
"$godot" --headless --path Mobile --import
"$godot" --headless --path Mobile --script tools/check_touch.gd
"$godot" --headless --path Mobile --export-pack iOS "$here/Native/WinterPass.pck"
test -s Native/WinterPass.pck
"$godot" --headless --main-pack "$here/Native/WinterPass.pck" --script "$here/Mobile/tools/check_touch.gd"
