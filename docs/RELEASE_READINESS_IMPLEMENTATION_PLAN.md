# Versea Android AAB release-readiness plan

This plan addresses the release risks found in the pre-build audit. It is
sequenced so licensing and signing decisions are settled before implementation
and testing.

## Confirmed first-release scope

- API.Bible, Crossway/ESV, and YouVersion text downloads are permitted for up to
  30 days under the user's confirmation of provider terms. Attribution is
  retained, and expired copies must be refreshed online.
- Narration is foreground-only: online audio may stream, and device TTS remains
  available for locally available text. Audio downloads are out of scope.
- Cloud accounts and cross-device sync are deferred. User study data remains
  local; backup/restore work is limited to the local JSON backup feature.

## Implementation status

- Implemented the 30-day provider download policy, local JSON backup and
  restore, migration-path fixes, focused regression tests, image optimization,
  and explicit EAS production AAB settings.
- `npm test`, Expo config validation, TypeScript checking, and standalone Expo
  Android export pass. The Gradle JavaScript bundle task also passed on the
  normal project path.
- The full local `:app:bundleRelease` still fails in Reanimated's native CMake
  build: Ninja cannot create a generated object directory beneath the deeply
  nested Windows project path. A short mapped drive did not help because
  autolinking resolved native package paths back to the original path. No AAB
  has been produced.
- Native Gradle release signing still points to the debug keystore. The EAS
  production profile requests remote credentials, but the Play upload
  credential and required EAS environment variables have not been verified.
- Device validation of database migrations and successful backup/image restore,
  provider account/rights checks, and Play internal-track QA remain outstanding.

## Release goal

Produce a production-signed Android App Bundle (`.aab`) that installs from a
Google Play testing track and passes the focused Bible, audio, notes, prayer,
offline, and data-safety checks below.

## Phase 0 — Set provider and release requirements

**Prerequisites**

- Confirm the provider account and current contract for each enabled text and
  audio source: API.Bible, Crossway, and YouVersion.
- For each source, record whether full-text downloads, local caching, audio
  streaming, and audio downloads are permitted, along with attribution and
  retention/refresh requirements.
- Confirm which providers are approved for the first Play test. If a provider's
  offline rights are unclear, leave its download option disabled until resolved.
- Decide whether the initial release remains local-only. The current app has no
  account-based sync; add sync only if it is an explicit product requirement.

**Deliverable / gate**

- A provider capability matrix that the app can enforce. Do not treat the
  presence of an API key as proof of offline or audio rights.

## Phase 1 — Make provider behavior match the approved rights

**Code areas:** `src/services/onlineBible.js`, `src/services/apiBible.js`,
`src/services/crossway.js`, `src/services/youversion.js`,
`src/db/seed.js`, `src/hooks/useVersions.js`, and
`src/screens/SettingsScreen.jsx`.

- Centralize provider capabilities: online reading, text download, audio,
  attribution, and cache-expiry policy.
- Show download controls only for versions approved for local storage.
- Apply each provider's actual retention/refresh rules when checking and
  reading downloaded content; show clear expired/offline-unavailable states.
- Ensure failed or interrupted downloads remove staging rows and preserve any
  previous complete download.
- Verify attribution is displayed in reading, comparison, and downloaded-version
  details where required.
- Treat `EXPO_PUBLIC_` values as client-visible. Restrict provider keys and
  quotas in their consoles; move any credential that must remain secret behind
  a backend rather than shipping it in the app.
- Test each approved provider with valid, invalid, expired, offline, and
  rate-limited responses without logging credentials.

**Acceptance checks**

- Online reading works when enabled; it is blocked with an understandable
  message when disabled.
- Only permitted versions can be downloaded, and permitted downloads work
  offline for the authorized period.
- Attribution and provider errors are visible; a failed download never appears
  as complete.

## Phase 2 — Fix production AAB generation and signing

**Code areas:** `eas.json`, `android/app/build.gradle`,
`android/gradle.properties`, and the Android build environment.

- Resolve the local native Reanimated CMake/Ninja path failure. The standalone
  Expo Android export and the Gradle JavaScript bundle task pass on the normal
  project path; a mapped-drive retry reproduced a `0xC0000005` JavaScript
  bundling crash and did not shorten the native package paths. Verify supported
  Node, Java, Gradle, and Android SDK versions, then retry from a clean build
  invocation or a genuinely shorter physical checkout.
- Configure and verify the EAS production Android signing credential using the
  Play upload key. Keep keystore files and passwords out of source control and
  logs.
- Verify the native release variant cannot silently ship with the debug
  keystore. Confirm whether EAS injects the production signing configuration
  for this native project, and adjust Gradle configuration if necessary.
- Make the intended production artifact explicit in the EAS profile
  (`app-bundle`) and confirm the version code increments for each upload.
- Build with the production profile, then verify the resulting file is an AAB,
  validate its signature, and upload it to an internal Play testing track.

**Acceptance checks**

- The release Gradle task completes and produces an `.aab`.
- The artifact validates and is signed with the configured Play upload key, not
  the debug key.
- Google Play accepts the bundle into an internal testing track.

## Phase 3 — Reduce install/download size

**Code areas:** `assets/daily/`, `assets/img/`, `app.json`, and
`src/data/dailyBackgrounds.js`.

- Record the current AAB size and largest bundled assets. The audit measured
  approximately 78 MB in `assets/` before packaging.
- Resize oversized photos to the largest display dimensions actually needed;
  recompress them or use a supported efficient image format while preserving
  visual quality and image-license records.
- Keep the Bible text files required for bundled offline reading unless a
  deliberate product decision changes that behavior.
- Rebuild and compare AAB size and visual quality on representative screens.

**Acceptance checks**

- No unintended image regressions; all daily backgrounds and screens still
  render offline.
- The final AAB size is recorded and within the team's chosen distribution
  target.

## Phase 4 — Define and verify narration behavior

**Code areas:** `src/hooks/useNarration.js`, `src/components/NarrationBar.jsx`,
`src/screens/SettingsScreen.jsx`, `app.json`, and `README.md`.

- Preserve offline device TTS for installed Bible text and document its
  foreground/background limitations clearly.
- If background playback is required for YouVersion audio, configure and test
  Android background playback, interruption handling, and lock-screen/player
  behavior.
- Add downloadable audio only when provider terms explicitly permit it; apply
  the same provider-specific storage and expiry enforcement as Bible text.
- Verify voice selection, playback speed, pause/resume, verse seeking,
  chapter transitions, sleep timer, network loss, and audio focus recovery.

**Acceptance checks**

- TTS works offline on the selected translation.
- Online audio reports connectivity/provider errors clearly and never claims
  to be downloaded when it is streamed.
- Background or offline audio behavior matches the approved product scope and
  provider rights.

## Phase 5 — Protect and recover personal study data

**Code areas:** `src/db/queries.js`, `src/services/backup.js`,
`src/store/vigil.js`, `src/services/journalImages.js`,
`src/screens/SettingsScreen.jsx`, and `src/db/migrations.js`.

- Keep the first release local-only unless sync is explicitly approved. Explain
  that notes and prayers stay on the device and what export does.
- Add a validated restore/import path for JSON backups if users are expected to
  move data between devices. Define how attached images and reminder IDs are
  restored; do not reuse stale notification IDs.
- Test export and restore with notes, prayers, images, highlights, bookmarks,
  reading progress, and malformed/incompatible backup files.
- Fix the malformed `NOT NOT NULL` declarations in the migration module before
  using it, and ensure the project has one clearly maintained schema/migration
  path.

**Acceptance checks**

- Exported data can be read and, if restore is in scope, restored without
  losing supported fields or silently accepting invalid data.
- The privacy disclosure matches actual local storage, network calls, and
  backup behavior.

## Phase 6 — Add focused checks and run device QA

**Code areas:** existing feature modules and a test setup (the audit found no
test script or test files).

- Add a minimal test runner only if needed, then cover the high-risk logic:
  provider response parsing, provider download eligibility/expiry, interrupted
  download cleanup, backup validation, and narration state transitions.
- Run project checks: resolved Expo config, TypeScript, Android JS export, and
  the native production bundle task.
- Test a release build on a physical Android device or Play internal track:
  fresh install, first launch, airplane-mode launch, Bible reading/search,
  offline download, comparison, TTS/audio, notes, prayer reminders, export,
  permissions, and upgrade over an earlier test build.

**Acceptance checks**

- Focused tests and static checks pass.
- The installed release build completes the scenarios above without crashes,
  data loss, or misleading success states.

## Phase 7 — Google Play testing-track checklist

- Confirm package ID, app name/icon, version name/code, target SDK, and
  production signing.
- Complete store listing, screenshots, content rating, privacy policy, and
  Data safety form.
- Confirm Bible translation/audio permissions and required attributions for
  every enabled provider.
- Upload the verified AAB to an internal testing track, install through Play,
  and review crash/ANR reports before expanding the test.

## Recommended execution order

1. Complete Phase 0 provider-rights decisions.
2. Implement and verify Phase 1 provider rules.
3. Resolve Phase 2 release build/signing before broad device QA.
4. Complete Phases 3–6 according to the agreed size, audio, and restore scope.
5. Pass Phase 7 checks before inviting external testers.

Do not consider the release ready until the AAB builds, validates, installs
from Play testing, and passes the acceptance checks for all features included in
that build.
