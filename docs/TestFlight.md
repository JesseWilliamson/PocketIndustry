# Internal iPhone testing

## Check the archive

Open **Actions → Winter Pass for iPhone**. Check the main branch run, or run it manually on main with the upload checkbox cleared. Look for the line “Verified the iPhone archive and embedded game.” A successful archive verifies compilation, resource packaging and arm64 support. Performance still needs testing on an iPhone.

The workflow uses a standard GitHub-hosted macOS runner, has a 20-minute job timeout and runs on changes to the game or build files. It never signs a push, a pull request or a fork. GitHub provides standard hosted runners for public repositories at [no charge](https://docs.github.com/en/actions/concepts/billing-and-usage).

## Optional simulator preview

Use **Actions → iPhone simulator preview → Run workflow** on main. This separate check builds a simulator-only version of Godot from the official 4.8 source. The [prebuilt simulator library](https://github.com/godotengine/godot/issues/126450) is Intel-only. The first run compiles the engine and subsequent runs can reuse the cached library. The device archive and TestFlight always use the original arm64 device template.

The preview launches the game on an iPhone 16e simulator, checks six deterministic in-game views of the locomotive for movement and saves those frames under **Artifacts → WinterPass-Simulator** for seven days. The simulator build uses the Compatibility renderer and a subset of the engine modules. It is intended for visual checks, and its performance is not representative of a phone.

## Set up Apple once

1. Use the [Apple Developer app](https://apps.apple.com/au/app/apple-developer/id640199958) to enrol as an individual if you use a personal developer account. Apple shows the local annual fee during enrolment. Wait for membership activation and accept any outstanding agreements.
2. In [Identifiers](https://developer.apple.com/account/resources/identifiers/list) register an explicit App ID for an iOS app using the bundle ID below. No special capabilities are needed.
3. In [App Store Connect](https://appstoreconnect.apple.com/apps) choose **Apps → + → New App**. Select iOS and the registered bundle ID. Choose an available app name, language and unique SKU. The app record is sufficient for an internal test.
4. Open **Users and Access → Integrations → App Store Connect API**. Request API access if prompted. Use a dedicated team key for signing and uploads. Check the role's access to Certificates, Identifiers & Profiles and Apple cloud-managed distribution. A team key can affect other apps in the same account. Download the .p8 file once to secure storage.

```
com.jessewilliamson.winterpass.ride7caf
```

## Store secrets privately

This repository is public. Never add the private key to the repository, chats, issues or a workflow input. Limit write access and review the workflow and scripts before enabling signing. In **Settings → Secrets and variables → Actions**, add each value as a separate repository secret.

| Name | Value |
| --- | --- |
| APPLE_TEAM_ID | Ten-character Team ID from your Apple developer membership |
| ASC_ISSUER_ID | Issuer ID from the Team Keys page |
| ASC_KEY_ID | Key ID for the dedicated App Store Connect key |
| ASC_PRIVATE_KEY | Full text of the .p8 file with both header and footer lines |

The workflow passes these values only to the manual upload step. That step writes the key outside the checkout and deletes the temporary file on exit. Revoke the key and remove the secrets if they are no longer needed.

## Install the ride

1. As the repository owner, select **Actions → Winter Pass for iPhone → Run workflow** and select main. Enable **Sign and upload to internal TestFlight**. Choose Run workflow. This requests Apple cloud signing for internal testing only.
2. When Apple finishes processing, open **App Store Connect → Apps → the app → TestFlight → Internal Testing**. Create a group, add your own App Store Connect user and add the build. Complete any required prompts.
3. Open the invitation on your phone in [TestFlight](https://apps.apple.com/au/app/testflight/id899247664). Install Winter Pass. To refresh an expired build, start a new manual workflow run.

[Apple enrolment](https://developer.apple.com/help/account/membership/program-enrollment/) · [App IDs](https://developer.apple.com/help/account/identifiers/register-an-app-id) · [API access](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api) · [Internal testing](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers)
