#!/usr/bin/env bash
# Install the editor and iOS templates in a disposable macOS runner.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${RUNNER_TEMP:?Run on a GitHub-hosted macOS runner}"
work="$RUNNER_TEMP/winter-tools"
mkdir -p "$work"
release=https://github.com/godotengine/godot-builds/releases/download/4.8-stable
editor="Godot_v4.8-stable_macos.$(uname -m).zip"
templates=Godot_v4.8-stable_export_templates.tpz
for file in "$editor" "$templates"; do
  curl -fsSL --max-time 420 --retry 2 -o "$work/$file" "$release/$file"
  grep -F "  $file" ci/SHA512SUMS | (cd "$work" && shasum -a 512 -c -)
done
ditto -x -k "$work/$editor" "$work"
template_dir="$HOME/Library/Application Support/Godot/export_templates/4.8.stable"
mkdir -p "$template_dir"
unzip -p "$work/$templates" templates/ios.zip > "$template_dir/ios.zip"
python3 Native/restore.py "$template_dir/ios.zip"
GODOT="$work/Godot.app/Contents/MacOS/Godot" bash ci/pack.sh
if [[ "${1:-device}" == simulator ]]; then
  lib="$RUNNER_TEMP/engine/libgodot.a"
  lipo "$lib" -verify_arch arm64
  cp "$lib" Native/WinterPass.xcframework/ios-arm64_x86_64-simulator/libgodot.a
else
  bash Native/archive.sh "$RUNNER_TEMP/build"
fi
