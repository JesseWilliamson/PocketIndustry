#!/bin/bash
# Create an iPhone archive without requesting a development certificate or device.
set -euo pipefail
cd "$(dirname "$0")"
build="$1"
mkdir -p "$build"
python3 restore.py
xcodebuild -version
xcodebuild -project WinterPass.xcodeproj -scheme WinterPass -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$build/WinterPass.xcarchive" \
  -derivedDataPath "$build/DerivedData" -disableAutomaticPackageResolution \
  CURRENT_PROJECT_VERSION="${GITHUB_RUN_NUMBER:-1}.${GITHUB_RUN_ATTEMPT:-1}" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO archive
app="$build/WinterPass.xcarchive/Products/Applications/WinterPass.app"
test -s "$app/WinterPass"
test -s "$app/WinterPass.pck"
cmp WinterPass.pck "$app/WinterPass.pck"
test -e "$app/PrivacyInfo.xcprivacy"
test -e "$app/Assets.car"
test -f "$app/Notices.txt"
plutil -lint "$app/Info.plist" "$app/PrivacyInfo.xcprivacy"
lipo "$app/WinterPass" -verify_arch arm64
echo 'Verified the iPhone archive and embedded game.'
