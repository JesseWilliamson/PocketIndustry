#!/usr/bin/env bash
# Godot 4.8's official "ios-arm64_x86_64-simulator" library only ships x86_64.
# Build an arm64 simulator engine, leaving the official device engine unchanged.
set -euo pipefail
cd "$(dirname "$0")/../simulator-godot"
test "$(git rev-parse HEAD)" = "6b1d9928daae3867beddb1110a99468b4b09cf34"
venv="$RUNNER_TEMP/simulator-tools"
python3 -m venv "$venv"
"$venv/bin/python" -m pip install scons==4.11.1 'zstandard; python_version < "3.14"'
"$venv/bin/scons" -j4 platform=ios target=template_release arch=arm64 simulator=yes \
  vulkan=no metal=no opengl3=yes accesskit=no optimize=none debug_symbols=no \
  scu_build=yes scu_limit=8 modules_enabled_by_default=no \
  module_gdscript_enabled=yes module_freetype_enabled=yes module_text_server_fb_enabled=yes \
  module_ogg_enabled=yes module_vorbis_enabled=yes module_webp_enabled=yes \
  module_jpg_enabled=yes module_svg_enabled=yes module_regex_enabled=yes \
  module_godot_physics_2d_enabled=yes module_godot_physics_3d_enabled=yes \
  module_meshoptimizer_enabled=yes module_mbedtls_enabled=yes
mkdir -p "$RUNNER_TEMP/engine"
cp bin/libgodot.ios.template_release.arm64*.a "$RUNNER_TEMP/engine/libgodot.a"
lipo "$RUNNER_TEMP/engine/libgodot.a" -verify_arch arm64
