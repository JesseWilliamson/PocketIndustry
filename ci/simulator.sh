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
launch=$(xcrun simctl launch --stdout="$RUNNER_TEMP/winter-out.log" --stderr="$RUNNER_TEMP/winter-errors.log" "$device" "$bundle")
echo "$launch"
pid=${launch##* }
sleep 6
for shot in 1 2 3 4 5 6; do
  kill -0 "$pid"
  xcrun simctl io "$device" screenshot "$RUNNER_TEMP/screen.png"
  sips -Z 1250 -s format jpeg -s formatOptions 92 "$RUNNER_TEMP/screen.png" --out "$out/view-$shot.jpg" >/dev/null
  sleep 2
done
kill -0 "$pid"
swift ../ci/check-frames.swift "$out"/view-*.jpg
