#!/usr/bin/env bash
# Run after ci/macos.sh on a hosted Apple Silicon Mac. Never use a personal simulator.
set -euo pipefail
cd "$(dirname "$0")/../Native"
: "${RUNNER_TEMP:?Use a disposable GitHub-hosted runner}"
out="$RUNNER_TEMP/preview"
mkdir -p "$out"
runtime=$(xcrun simctl list -j runtimes | python3 -c '
import sys,json
items=[r for r in json.load(sys.stdin)["runtimes"] if r.get("isAvailable") and ".iOS-" in r["identifier"]]
if not items: sys.exit("No simulator runtime for iOS")
print(max(items, key=lambda r:tuple(map(int, r["version"].split("."))))["identifier"])')
echo "Creating a fresh iPhone 16e on $runtime"
device=$(xcrun simctl create WinterPass com.apple.CoreSimulator.SimDeviceType.iPhone-16e "$runtime")
cleanup() {
  tail -n 60 "$RUNNER_TEMP"/winter-*.log 2>/dev/null || true
  xcrun simctl shutdown "$device" || true
  xcrun simctl delete "$device" || true
}
trap cleanup EXIT
xcrun simctl boot "$device"
xcodebuild -quiet -project WinterPass.xcodeproj -scheme WinterPass -configuration Release \
  -sdk iphonesimulator -destination "platform=iOS Simulator,id=$device" \
  -derivedDataPath "$RUNNER_TEMP/sim" -disableAutomaticPackageResolution \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
app="$RUNNER_TEMP/sim/Build/Products/Release-iphonesimulator/WinterPass.app"
cmp WinterPass.pck "$app/WinterPass.pck"
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
xcrun simctl bootstatus "$device"
xcrun simctl install "$device" "$app"
# Wait for six real frames from the game instead of sampling the static
# system launch screen while the hosted simulator is warming up.
container=$(xcrun simctl get_app_container "$device" "$bundle" data)
mkdir -p "$container/Documents/preview"
swiftc ../ci/check-frames.swift -o "$RUNNER_TEMP/check-frames"
export SIMCTL_CHILD_PASS_EXTERIOR=1
export SIMCTL_CHILD_WINTER_PASS_OUTPUT="$container/Documents/preview"
export SIMCTL_CHILD_WINTER_PASS_FRAMES=103,162,274,330,394,525
xcrun simctl launch --stdout="$RUNNER_TEMP/winter-out.log" --stderr="$RUNNER_TEMP/winter-errors.log" "$device" "$bundle"
for tick in {1..100}; do
  if [[ -s "$container/Documents/preview/0525.png" ]]; then break; fi
  if (( tick % 10 == 0 )); then
    tail -n 15 "$RUNNER_TEMP"/winter-*.log 2>/dev/null || true
    ls -lh "$container/Documents/preview"
  fi
  sleep 4
done
for frame in 0103 0162 0274 0330 0394 0525; do
  pic="$container/Documents/preview/$frame.png"
  if [[ ! -s "$pic" ]]; then
    echo "Missing in-game frame $frame"
    xcrun simctl io "$device" screenshot --type=jpeg "$out/view-startup.jpg" || true
    exit 1
  fi
  sips -s format jpeg -s formatOptions 94 "$pic" --out "$out/view-$frame.jpg" >/dev/null
done
"$RUNNER_TEMP/check-frames" "$out"/view-*.jpg
