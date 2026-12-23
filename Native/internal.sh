#!/bin/bash
# Invoke only in the separate, manual TestFlight step on a hosted Mac.
set -euo pipefail
cd "$(dirname "$0")"
build="$1"
umask 077
: "${ASC_PRIVATE_KEY:?Set ASC_PRIVATE_KEY under Actions secrets first}"
: "${ASC_ISSUER_ID:?Set ASC_ISSUER_ID under Actions secrets first}"
: "${ASC_KEY_ID:?Set ASC_KEY_ID under Actions secrets first}"
: "${APPLE_TEAM_ID:?Set APPLE_TEAM_ID under Actions secrets first}"
[[ "$APPLE_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]] || { echo "Check APPLE_TEAM_ID"; exit 1; }
[[ "$ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ ]] || { echo "Check ASC_KEY_ID"; exit 1; }
[[ "$ASC_ISSUER_ID" =~ ^[A-Fa-f0-9-]{36}$ ]] || { echo "Check ASC_ISSUER_ID"; exit 1; }
test -d "$build/WinterPass.xcarchive"
private="$(mktemp -d)"
trap 'rm -rf "$private"' EXIT
key="$private/AuthKey_$ASC_KEY_ID.p8"
printf '%s\n' "$ASC_PRIVATE_KEY" | tr -d '\r' > "$key"
unset ASC_PRIVATE_KEY
grep -q '^-----BEGIN PRIVATE KEY-----' "$key" || { echo 'Use the complete .p8 file as the secret.'; exit 1; }
python3 - "$private/export.plist" <<'PY'
import os, plistlib, sys
with open(sys.argv[1], "wb") as f:
    plistlib.dump(dict(method="app-store-connect", destination="upload", teamID=os.environ["APPLE_TEAM_ID"],
        signingStyle="automatic", testFlightInternalTestingOnly=True, uploadSymbols=True,
        manageAppVersionAndBuildNumber=False), f)
PY
xcodebuild -exportArchive -archivePath "$build/WinterPass.xcarchive" \
  -exportOptionsPlist "$private/export.plist" -exportPath "$build/out" \
  -allowProvisioningUpdates -authenticationKeyID "$ASC_KEY_ID" \
  -authenticationKeyIssuerID "$ASC_ISSUER_ID" -authenticationKeyPath "$key"
