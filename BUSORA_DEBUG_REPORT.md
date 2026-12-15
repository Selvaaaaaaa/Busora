# Busora P0 and P1 remediation

## 16 December 2026 · Tracking reliability after 74314ac

**PASS locally.** WebSocket subscriptions and GPS submissions now run blocking database work off the event loop. The passenger app keeps the latest selected position during a fleet refresh. When a socket goes silent for the configured activity threshold (60 seconds by default), it reconnects and polls until live updates return. Switching buses cancels the old timers.

- Backend tests reproduced blocking reads and now verify reconnection, driver privacy and rejection of old fixes. 31 tests and 28 subtests passed with 9 warnings.
- A local run with fake storage handled 100 requests at concurrency 10, including 20 GPS writes. All 32 simulated subscribers received all 20 updates. Median response time was 9.5 ms and the 95th percentile was 23.4 ms. Hosted capacity remains unverified.
- The new passenger test reproduced a lost position on the old controller. The final suite passed 7 passenger tests, 1 Chrome session test and 8 driver tests. Local Flutter 3.41.4 framework edits caused compilation errors. Testing used matching clean libraries in a separate directory and left the installed SDK untouched. An initial mock stream stalled during cleanup and was corrected.
- Frontend lint, both TypeScript checks, production build and isolated Chrome login, renewal, CSRF and logout checks passed. Both npm lockfiles and the recorded Python runtime snapshot returned no known advisories. Live package versions were not inspected.

**BLOCKED** pending isolated hosted services. **NOT TESTED** on physical devices or with production signing keys. Follow the [device checklist](BUSORA_DEVICE_TESTS.md) and verify silent connection recovery, tracking during screen lock, OTP delivery and SOS with test accounts. No production data was accessed.

## 15 December 2026 · Local fixes after review of f610209

**HOLD for staging and devices.** Local changes on main only. Earlier branch and deployment notes below are historical. No production services, real accounts or signing keys were used. No commit, push or deployment.

- Passenger tracking no longer depends on the admin user directory. Web and passenger sign-in keep the OTP prompt visible. Native passenger renewal cookies use secure storage across restarts. Automatic retries are limited to reads.
- Driver lookup uses the assigned bus directly. Public buses and all public location variants omit driver identifiers. GPS acknowledges stale fixes as rejected. ETA distinguishes metres per second from kilometres per hour. Passenger selection resets ETA, reconnects sockets and ignores late responses. Web maps keep fleet polling and compare timestamps.
- Driver controls expose SOS without requiring GPS, show tracking errors, stop locally before reporting offline and retry a failed offline update up to three times while the dashboard remains active. Stationary reporting still depends on OS location delivery. SMS and web next-stop estimates use proximity and can be ambiguous on loops.
- Account changes enforce password rules, account-bound email codes and session invalidation. Mobile OTP deletion uses the current password plus the emailed code. New addresses are normalized. Web profile saves check server responses and store a resized JPEG for a changed photo. Admin creation, pagination and blocking use the matching API.
- Anonymous reports hide contact details, reporter ID and image paths from other passengers. User CSV imports only update profile fields on existing IDs. Use Add User for new accounts. Notification lists use authenticated requests, with the web inbox refreshing every 15 seconds. Delay alerts respect opt-outs and skip unchanged statuses. Activity and driver stats use stored data.
- Staging uses explicit settings and separate output. Backend startup checks the allowlist before loading services. SMTP accepts EMAIL_USERNAME and falls back to the sender for existing deployments. Hosted Storage remains disabled in staging.

| Local check | Result |
| --- | --- |
| Backend with fake services | PASS · 30 tests and 28 subtests, 9 warnings. Previously 18 tests and 17 subtests. |
| Windows cp1252 | PASS · all 30 tests, including the previously failing mail cases |
| Web | PASS · both TypeScript projects, lint and production build. Non-fatal Zod annotation warnings. |
| Offline Chrome with mock services | PASS · route selection without admin access and OTP prompt after a challenge. Map children were stubbed. |
| Flutter | PASS · both analyzers, 8 driver tests, 6 passenger VM tests and 1 passenger Chrome test |
| Staging | PASS locally · rejected missing origins, built with synthetic URLs, checked API, socket and auth rewrite, scanned output for known live identifiers |
| Hosted isolation, delivery and end-to-end behavior | BLOCKED · isolated resources and configuration still need confirmation |
| Physical devices, signed APKs and CI on these changes | NOT TESTED |

Regression coverage is in backend/tests/test_release_blockers.py, backend/tests/test_staging_configuration.py, driver_app/test/session_renewal_test.dart and user_app/test/{session_tracking_test,sign_in_test}.dart. The two React checks used an external local harness.

### Manual checks for the owner

1. Confirm independent resources before testing. Use staging/.env.example and staging/allowlist.example.json as templates. Set ENV=staging and BUSORA_STAGING_ALLOWLIST to the approved JSON in the service environment. Keep secrets out of Git. Confirm the Firebase project is distinct, Redis is dedicated and sandbox mail forwarding is off. No hosting or billing changes were made.
2. Use npm run build:staging with just the allowlist and no inherited VITE variables. Inspect the new dist-ssr/staging-* directory including vercel.json. The standard frontend rewrite remains live. Set --dart-define=API_BASE_URL=https://STAGING-HOST/api for both apps and omit WS_BASE_URL so it derives from that host.
3. With synthetic accounts verify email delivery, 2FA, account changes, session revocation, notification preferences and anonymous reports across accounts. Check driver offline status after reconnection, SOS without location, stationary and locked-screen GPS through expiry, and bus switching using the [19 device scenarios](BUSORA_DEVICE_TESTS.md). Check signed releases independently.
4. Historical mixed-case addresses, imported passwords and old anonymous attachments were not inspected or migrated. Any historical data review requires separate authorization.

## Phase 5 · Pre-push safeguards

**BLOCKED.** The local `codex/phase-4-verification` branch still points to `4230e6a` with its changes uncommitted. Vercel project metadata does not expose the effective Root Directory or an existing ignore command. The earlier Phase 2 branch produced a Vercel preview. Confirm Vercel will read the checked-in branch exclusion from its configured root or verify an approved dashboard equivalent before a push. The separate approval to commit and push remains pending.

| Area | Status | Evidence |
|---|---|---|
| Vercel branch exclusion | PASS locally, BLOCKED remotely | `frontend/vercel.json` disables automatic deployments for the exact verification branch. The main branch and the two existing rewrite rules retain their behavior. Render confirms its linked branch is main and both automatic deployments and PR previews are off. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration) |
| Preview isolation | BLOCKED on existing project | The same unqualified Vercel variable records target Development, Preview and Production. Variable values were not decrypted or exposed. Independently, `/api/auth/*` routes to live Render even with a different `VITE_API_BASE_URL`. A preview could contact shared Firebase directly and invoke API flows backed by production Firebase, Redis or email. No remote preview or live data request was made. |
| Staging configuration | PASS locally, NOT TESTED hosted | `frontend/vercel.staging.example.json` disables all automatic Git deployments and uses a non-resolving auth placeholder. Apply in a separate staging build context with an independently reviewed staging API, Firebase project, Redis and mail sandbox. The staging template and acceptance gate are in the [release runbook](BUSORA_RELEASE_READINESS.md#hosted-integration-and-migration). |
| Android verification artifacts | PASS locally | `.github/workflows/ci.yml` labels both the download and enclosed APK as debug-signed verification. The release uploads require successful execution of the existing signing script and signature check on main. Release jobs download only the signed artifact names. Five event/ref scenarios per app and failure outcomes confirmed separation. |
| Android signatures | PASS for local control flow, NOT TESTED with real credentials | Simulated tooling rejected insecure URLs, missing inputs, invalid signatures and a debug certificate, allowed a simulated valid signer, and cleaned up the temporary key file. No real key or APK was produced. Actual signed releases require an Android SDK runner and the configured release keys. |
| Ignore protection | PASS | `.gitignore` now covers APK, AAB, APKS, signer sidecars, named local signing property files, Gradle and CMake caches, and Vercel local metadata. Existing key formats remain covered. Checked 16 ignored paths and verified legitimate configuration and wrapper paths remain visible. |
| Windows Flutter compatibility | PASS | `scripts/test-passenger-browser.ps1` remains scoped to Flutter 3.41.4 on Windows. The actual Chrome regression passed and the installed source hash matched before and after the run. A synthetic incompatible-source failure exercised cleanup as well. Both cases used an isolated temp directory and left no copied Flutter tooling. Requires a prepared SDK, installed Chrome, resolved passenger dependencies and access to the SDK cache. Uses Flutter's private tool layout and absolute cached package URIs. Other Flutter versions use their stock runner. Abrupt process termination can prevent PowerShell from running its cleanup block. |
| Workflow and Git checks | PASS locally, NOT TESTED remotely | Both workflows passed actionlint. Bash signing syntax, Vercel JSON and trigger assertions, ignore probes and whitespace checks passed. No new GitHub run, commit, push, merge or deployment. |

The 13 shared Vercel names all have **Development, Preview and Production** scopes without branch-specific overrides in the returned metadata.

- API and WebSocket — `VITE_API_BASE_URL`, `VITE_WS_BASE_URL`
- Firebase — `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`
- Maps — `VITE_TOMTOM_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAP_ID`

### Proposed commit

Recommended message — `Isolate Busora verification deployments and gate signed Android releases`.

| Group | Proposed paths |
|---|---|
| CI and ignore rules | `.github/workflows/ci.yml`, `.github/workflows/keep-alive.yml`, `.github/scripts/build-signed-apk.sh`, `.gitignore` |
| Vercel | `frontend/vercel.json`, `frontend/vercel.staging.example.json` |
| Driver | `driver_app/lib/services/session_service.dart`, `driver_app/test/session_renewal_test.dart` |
| Passenger and browser verification | `user_app/lib/networking/dio_client.dart`, `user_app/lib/repositories/auth_repository.dart`, `user_app/lib/repositories/token_storage.dart`, `user_app/test/browser_session_test.dart`, `scripts/test-passenger-browser.ps1` |
| Dependency manifests and locks | `package.json`, `package-lock.json`, `frontend/package.json`, `frontend/package-lock.json` |
| Release documentation | `BUSORA_DEBUG_REPORT.md`, `BUSORA_RELEASE_READINESS.md`, `BUSORA_DEVICE_TESTS.md` |

Keep the user's pre-existing `driver_app/android/gradle/wrapper/gradle-wrapper.properties` edit uncommitted. No deployable staging environment, signed Android build, remote CI result or device acceptance is implied by the local checks. The [Vercel settings checklist](BUSORA_RELEASE_READINESS.md#confirm-the-verification-branch-exclusion) gives the exact dashboard fallback and the verification required before approving the push.

## Phase 4 · 15 December 2026

**NOT READY.** The following results supersede the earlier release follow-up. Local verification branch `codex/phase-4-verification`, base `4230e6a`. Work remains uncommitted. No push, merge, deployment, production Firebase access or signing key creation occurred. The existing driver Gradle edit is unchanged.

See [release instructions, isolation, migration and rollback](BUSORA_RELEASE_READINESS.md) and [19 physical acceptance cases](BUSORA_DEVICE_TESTS.md). These include the owner approval sequence and exact commands for Git and PowerShell signing.

### Browser runner root cause

**FAIL** with the original Windows runner. From user_app, reproduce with Flutter 3.41.4, Dart 3.11.1 and Chrome 158.0.8127.108 using `flutter test --no-pub --platform chrome --dart-define=SAME_ORIGIN_AUTH=true --dart-define=API_BASE_URL=https://example.invalid/api -r expanded test/browser_session_test.dart`. Loading stalled before the first assertion. The isolated browser log showed HTTP 404 for both `/canvaskit/chromium/canvaskit.js` and `/canvaskit/chromium/canvaskit.wasm`. Both files exist in the SDK. In `flutter_tools/lib/src/test/flutter_web_platform.dart`, the local handler turns the URI into a Windows path before testing for the literal prefix `canvaskit/`. The separator mismatch rejects the requests before Flutter initializes. The previous no-space junction alone could not change that behavior.

**PASS** twice with `scripts/test-passenger-browser.ps1`. Run from the root with PowerShell and Flutter on PATH, or pass `-FlutterRoot` pointing to a prepared SDK. For the Windows native hook issue use a no-space SDK path or junction. Run `flutter pub get --enforce-lockfile` inside user_app first. The helper copies the 3.41.4 tool library to a unique temporary directory, uses the URL path for that one comparison and launches the original Dart test entry point. It leaves the installed SDK and assertions untouched. The final helper removes its temporary copy. Other SDK versions run the normal command. Keep the Linux CI runner unchanged and retire the workaround once the stock Windows command passes. This is a tooling workaround, not an upstream SDK update.

### Final regression record

| Status | Check | Evidence and comparison |
|---|---|---|
| PASS | Backend and authentication | Python 3.14 compilation and 17 tests plus 13 subtests passed again, including proof, OTP, 2FA, role checks and driver rotation. Isolated Chrome first-party login, refresh, CSRF rejection and logout passed again. There were 26 warnings including framework deprecations and the short fixture JWT key. |
| PASS | Driver and passenger | Both offline Pub lock checks and analyzers passed. Driver 7 including renewal, reconnect and logout. Passenger VM 1. Same counts as prior follow-up. Browser 1 now reaches and passes its assertions. |
| PASS | React | Node 24.24.0 and 26.13.1 lint, app and Node TypeScript checks and Vercel-mode production builds passed. 72 precache entries. Zod comment warnings remain. Both npm CI dry runs passed and a clean temporary frontend install with lifecycle scripts disabled installed 720 packages. |
| PASS | Passenger web | JavaScript release build with first-party auth and a placeholder API passed. Secure-storage WebAssembly dry-run warnings remain. Wasm is NOT TESTED as a deployment target. |
| PASS | Dependency checks | npm audit root 0 and frontend 0, unchanged. pip-audit found no known advisories in the previously resolved Python runtime snapshot. A fresh Python 3.11 dependency resolution is NOT TESTED. |
| PASS | Local CI checks | Both workflows passed actionlint 1.7.12. Twelve local expression cases covered PRs, path changes and dispatch choices for both apps. All 47 Python source and test files parsed with 3.11 grammar. Bash syntax passed. Signing rejected missing inputs and HTTP URLs. Both PowerShell runbook blocks parsed. Git diff whitespace passed with line ending notices. |
| FAIL | Previous main Actions run | Both mobile jobs failed static analysis. No release jobs ran. This result predates the pending changes. |
| NOT TESTED | New GitHub run | No push or dispatch. Hosted Python 3.11, Java 21, Ubuntu Flutter, caches, secrets, merge result and APK outputs remain unverified. |
| FAIL | Old APK release suitability | Both historical APKs verify as v2 but use debug certificates. They do not include the current patches. |
| BLOCKED | Current Android release | No Android SDK, adb, apksigner CLI or four local signing inputs. No new artifacts. Verify Gradle compatibility, signed outputs, permission merging, update path and approved fingerprint before release. |
| BLOCKED | Hosted acceptance | Vercel and Render metadata inspected. No isolated staging configuration confirmed. The frontend rewrite and driver fallback currently target live Render. No live data or delivery tests. |
| NOT TESTED | Physical devices | No Android or iOS device runs. GPS continuity across lock, battery restrictions, loss of connectivity and actual token expiry still require field evidence. |

### Phase 4 file changes

- Added the Windows helper above. No product or assertion changes were needed for the browser issue.
- Updated `.github/workflows/ci.yml` to match Vercel Node 24, use strict installs, cache pip inputs, enforce Flutter locks, honor dispatch app selection, fail missing artifacts and require all four CI jobs before either release. Restricted default repository permissions. Updated `.github/workflows/keep-alive.yml` to use the health endpoint and fail on HTTP errors with no token permissions.
- Hardened `.github/scripts/build-signed-apk.sh` URL checks and required Android SDK signature verification before upload. Expanded `.gitignore` for keystore formats. Earlier edits to the signing script, CI, auth, dependencies and driver tests are retained.
- Added the linked release and field-test documents. Keep the live endpoint out of staging, coordinate client updates before enforcing the new contracts and prevent debug-signed APK distribution.

## 15 December 2026 release follow-up

**Release on hold.** Local edits are on `codex/phase-2-release-fixes` at `4230e6a`. The pre-existing driver Gradle 9.7.1 wrapper edit is preserved. No commit, push, deployment, production Firebase access or signing credential handling occurred during this follow-up. The dated results below supersede the earlier baselines.

### Changes

- In `driver_app/lib/services/session_service.dart`, remove credentials written by a late renewal if logout or a session switch happened during the secure-storage write. In `driver_app/test/session_renewal_test.dart`, cover logout while the HTTP response is pending and verify GPS publication after the five-second network retry delay. The exact interleaving of two native isolates during a storage write still needs device verification.
- In `user_app/lib/networking/dio_client.dart`, `user_app/lib/repositories/auth_repository.dart` and `user_app/lib/repositories/token_storage.dart`, route web release auth calls through the current origin, request cookie sessions and remove legacy browser refresh tokens. Native storage is unchanged. The Flutter web CI bundle enables `SAME_ORIGIN_AUTH` and packages a Vercel rewrite using the configured API destination. Other hosts need an equivalent proxy. Added `user_app/test/browser_session_test.dart` for login, proof forwarding, token storage and session restoration.
- In `.github/workflows/ci.yml`, pin both apps to Flutter 3.41.4 after moving stable produced 20 driver and 17 passenger analysis findings. Run mobile checks on PRs with a placeholder API, enforce lint and both TypeScript checks, install backend test requirements and propagate pytest failures. Previous jobs could report success after command failures.
- In the workflow and `.github/scripts/build-signed-apk.sh`, separate verification APKs from main releases. Main publication requires HTTPS and all signing inputs. Each app needs its existing keystore and matching passwords and alias in protected GitHub secrets with prefixes `DRIVER_ANDROID_` and `USER_ANDROID_` and suffixes `KEYSTORE_BASE64`, `STORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. The job creates a temporary file with restricted permissions and cleans it on exit. Local Gradle builds retain the existing debug fallback and must not be distributed as production releases.
- Updated root and frontend `package.json` and `package-lock.json`. Scoped Firestore to gRPC JS 1.14.7 and Workbox to glob 14.0.6. Both overrides are outside upstream declared ranges and need review when parents update. Moved i18next to the patched 26.x line and refreshed TypeScript ESLint within 8.x. A trial npm automatic fix on a copy downgraded Workbox and reintroduced a high finding, so it was discarded.

### Verification

| Status | Evidence |
|---|---|
| Passed | Isolated backend 17 tests and 13 subtests, unchanged. Includes OTP, 2FA, proof reuse, authorization and driver rotation. Local Chrome against mocked services passed login, HttpOnly refresh, CSRF rejection and logout. Test-only short JWT key and library deprecation warnings remain. |
| Passed | Both Flutter analyzers clean. Driver 7 tests (previously 6), passenger VM widget 1 (previously 1). Flutter JavaScript release build passed with same-origin auth. Generated Vercel routing checked with an invalid placeholder domain. Wasm compatibility warnings remain for secure storage. |
| Passed | Frontend ESLint, both TypeScript projects and Vercel-mode production build. Same 72 PWA precache paths before and after the glob override. English and Tamil interpolation and both Node Firestore imports passed locally. Rollup emitted Zod comment warnings. |
| Passed | Root npm audit 4 to 0, frontend 15 to 0. Both npm CI dry runs passed. Rechecked the Phase 2 Python runtime snapshot with pip-audit, zero known advisories. Flutter lockfiles unchanged, previous Pub audit not repeated. |
| Passed | Workflow YAML parsing, signing script syntax, rejection of missing credentials and HTTP API URLs, and Git whitespace checks. |
| Passed | Independently compiled the passenger browser checks with mocked Dio responses and ran them in headless Chrome on loopback. Verified first-party login and registration, proof forwarding, legacy refresh removal and access-session restoration. The temporary HTTP server initially had a shutdown error. A clean rerun exited 0. |
| Failed to load | Flutter's Chrome runner stalled before running the new browser test on Windows, including a retry through a no-space project junction. Both test browsers were stopped. The compiled harness result does not establish that the Flutter runner passes. The CI browser step has a five-minute timeout and remains mandatory. |
| Blocked | Android SDK unavailable locally. Gradle 9.7.1 with AGP 8.9.1, release APK signatures and upgrade continuity need testing. No physical Android or iOS GPS checks. Test screen lock, token expiry, reconnection and logout on devices. |
| Unverified | Updated GitHub Actions have not run remotely. Vercel project and Render service identified, but no isolated hosted backend confirmed. Verify real cookies, email, Firestore transactions, Redis concurrency and cross-client access with test infrastructure. Offline driver logout still needs connectivity for server revocation. |

## Historical baseline

14 December 2026 · Working tree based on `48f26b9`

## Phase 2

**Release remains on hold.** Local tests cover the driver renewal and first-party browser authentication mechanisms. Physical-device tracking, the deployed Vercel-to-Render path, real service integration, and Android release signing still need release verification.

| Task | Root cause and change | Verification and remaining work |
|---|---|---|
| Driver GPS and session renewal | The background service captured one access token for its entire run, and the app stored the token in preferences. The driver now uses platform secure storage and a session-bound refresh credential. Both publication paths share automatic renewal and retry a rejected access token once. The server reserves rotation atomically and returns the same short-lived result to authenticated retries. The background loop retains the latest fix during temporary failures and stops for revoked sessions. Sign-out clears tracking and credentials locally and revokes the session when reachable. | Driver tests passed for concurrent publication after expiry, revoked refresh, temporary failure with throttling, a bounded retry after a 401, and logout stopping subsequent publication. The backend concurrent test ran the Redis Lua rotation in an isolated Redis-compatible test double. Real Android/iOS foreground, locked-screen background, reconnect and logout behavior still need device checks. An offline logout clears the device immediately, while server revocation requires a successful request. Drivers with older locally stored credentials must sign in again. |
| Browser authentication | Direct browser calls to a different site relied on cookies that the frontend could neither read nor reliably send. The approved Vercel rewrite keeps React auth requests first-party and forwards them to the existing Render API. Browser login and registration use cookie-only refresh delivery. Refresh and logout require the CSRF header, and auth responses carrying session data prohibit caching. | The Vercel-mode build and isolated HTTPS cookie login, refresh and logout regressions passed. The deployed rewrite and hosted service settings still need preview verification. The independent Flutter web artifact has no verified hosting rewrite. [Vercel external rewrites](https://vercel.com/docs/routing/rewrites) |
| Registration and sign-in security | The previous registration flow trusted an email-wide flag. Verification now returns a high-entropy one-time proof, stores only its digest and requires it during the existing account-creation transaction. The approved sign-in flow enforces email OTP for opted-in accounts, limits attempts, consumes codes once, and requires the second-factor claim on subsequent protected requests and refreshes. | Isolated tests passed for incorrect registration proof, OTP expiry, attempted reuse, and the requirement to complete the second factor before issuing tokens. Older clients need the coordinated update for registration and 2FA sign-in. Firestore concurrency and real email delivery remain unverified. |
| Dependencies | The Python code now uses the existing PyJWT dependency and removes python-jose and its ECDSA dependency path. The runtime minimum for dnspython is 2.9.2. JavaScript advisories were audited again against both current lockfiles. | npm still reports 15 frontend entries (four high and 11 moderate) and four high root entries. Both catalogs report zero critical. The high entries trace to Firebase's Node Firestore gRPC server dependencies. No Firestore server use was found in the React source. Glob/minimatch findings are in lint and PWA generation, and i18next uses repository translation assets. The audited resolutions require incompatible versions or dependency graph changes that were not applied. |
| Frontend lint and types | Removed desktop map requests and state whose results had no UI consumer. Kept data used by the map and fixed inaccurate hook dependencies and unused imports. | Updated lockfile build, lint, application TypeScript and Vite TypeScript checks passed. Phase 1 had five lint errors, four warnings and seven application TypeScript errors. |
| Flutter test execution | Flutter's Windows native hook invocation split the SDK executable path on spaces. A temporary no-space junction to the existing SDK let both suites reach assertions without putting a local path in the project. The passenger test exposed duplicate disposal of Riverpod-owned controllers, which was removed. | Both suites passed. Driver ran six tests and passenger ran one. The Windows SDK launcher still needs the no-space path on this machine. |
| Android signing | Both Android projects now support an opt-in release keystore through `BUSORA_ANDROID_KEYSTORE`, `BUSORA_ANDROID_STORE_PASSWORD`, `BUSORA_ANDROID_KEY_ALIAS`, and `BUSORA_ANDROID_KEY_PASSWORD`. Partial configuration fails with an explicit error. The existing local fallback and Gradle wrapper edit were preserved. | No signing credentials were created or accessed. The release pipeline has no verified production identity and still falls back to debug signing without the variables. Verify the certificate and upgrade compatibility with previously distributed APKs before distributing a release. |

The Phase 2 backend suite passed **17 tests and 13 subtests**. It covers the Phase 1 authorization and GPS regressions along with browser cookie rotation, registration proof checks, second-factor enforcement, competing driver refresh requests and session revocation. A separate headless Chrome run passed first-party login, HttpOnly cookie visibility, CSRF rejection, renewal and logout against an isolated localhost API. It used Chrome's third-party-cookie phaseout test flag. Frontend lint and both TypeScript projects passed. Both Flutter analyzers reported no issues and both test suites passed with the temporary SDK junction. The updated isolated Python runtime audit reported no known vulnerabilities. OSV returned no advisories for the 142 hosted package versions in the two Flutter lockfiles. Compose configuration and Git whitespace checks passed.

Source changes are in FastAPI auth, OTP, JWT, Redis revocation and authorization code, backend dependency manifests and tests, React auth and map components, Vite/Vercel routing, Flutter auth and driver tracking services, the driver secure-storage manifest and generated plugin registrants, Apple Keychain entitlements, Flutter tests and the two Android app Gradle files. No production Firebase data was accessed. No commit, push or deployment was made.

## Phase 1 baseline

**Release remains on hold.** Thirteen regression tests passed with isolated Firebase, Redis and delivery boundaries. The remaining release blockers include cross-site session renewal, registration proof binding, dependency advisories and Android signing. The audit contains 25 findings, including three P0 and twelve P1 findings. This pass covers P0 and P1 only.

## Changes and verification

| Finding | Actual change | Verification and remaining work |
|---|---|---|
| B01 · P0 | Added a shared server-side bearer, live account-state, role and ownership policy. Applied it to account administration, profile/settings, operational admin routes, dashboard analytics, notification inboxes and reporter-scoped writes. The web CSV uploader and Flutter driver report screens now send their session credential. Public route and bus reads remain available. | Isolated regressions passed for representative admin routes, denial before storage, account blocking, owner/admin reads, wrong token purpose and expiry. Complete cross-client role and ownership acceptance still requires isolated service accounts and seeded data. |
| B02 · P0 | Profile and auth responses now project explicit user fields. Both profile reads require the owner or an administrator. Legacy name fields still populate the normal client fields. | Both profile endpoints passed owner and admin checks using a record with a password and an extra private field. |
| B03 · P0 | All four HTTP location writers require the assigned driver. Where the request includes a driver ID, it must match the bearer. Passenger WebSockets accept subscriptions and reject incoming publication. The active Flutter driver publisher already sends a bearer over HTTP. | All four writers passed isolated checks with anonymous, passenger, other-driver and assigned-driver principals. A socket receiving input closed and did not call RTDB. Live fleet integration is unverified. Existing tokens lack a token-purpose claim, so users must sign in again after release. Continuous driver tracking across token expiry remains a release blocker because the driver app has no automatic renewal flow. |
| B04 · P1 | Excluded service-account, private-key and environment files from the backend Docker context. | Repo configuration reviewed. The Docker daemon was unavailable for the sentinel build. Historical image exposure is unknown. |
| B05 · P1 | Implemented the existing password recovery route. It transactionally checks purpose, age and attempt limit, replaces the password hash, advances the session version and consumes the OTP. Protected access and refresh check that version. | Passed the route and transaction-logic tests for valid, expired, wrong and consumed codes. Firestore transaction concurrency and SMTP delivery still need isolated integration testing. |
| B06 · P1 | Login and registration set session cookies. Refresh cookie scope includes logout. The web client requests cookies, persists a rotated access token, calls server logout and stops saving refresh tokens in local storage. Redis uses one atomic operation to consume a rotated refresh token. | Same-origin HTTPS cookie and logout regression passed with a Redis double. Browser JavaScript still needs access to the CSRF cookie and the browser must send the API refresh cookie. The separate Vercel and Render origins need a confirmed same-origin/session topology to close this finding. |
| B07 · P1 | Added required JWT purpose, expiry and subject checks and enforced disabled-account policy on login, refresh and protected routes. Recovery invalidates sessions with an older credential version. | Passed wrong-purpose, expired-token and blocked-user checks. The account 2FA flag still has no login challenge flow. Driver credential storage remains in shared preferences. |
| B08 · P1 | Send and resend share a transactional cooldown and cryptographic code generation. Verification updates attempts in a transaction. Registration checks challenge purpose and expiry and consumes it in the same transaction as account creation. | Shared cooldown, wrong purpose and consumption checks passed. Registration still relies on an email-scoped verified challenge. Binding the proof to the registering client requires a registration handoff coordinated across web and Flutter. |
| B09 · P1 | Removed the incompatible client-side snapshot method from the Firebase Admin open-feed path. | API regression passed for empty and populated fixtures, including the public field projection. |
| B10 · P1 | Passenger builds require a configured HTTPS API URL and use Flutter's existing socket-origin derivation. CI no longer supplies an override containing the REST /api path. | Parsed workflow YAML and ran a standalone Dart check for the derived socket origin. Signed APK and release web subscription checks remain outstanding. |
| B11 · P1 | Validated finite coordinates and nonnegative speed across HTTP publishers, rejected malformed or far-future timestamps and applied monotonic RTDB transactions. Duplicate and older fixes do not broadcast. The existing speed unit is preserved. | Isolated regressions passed for invalid input, malformed timestamps, duplicates, out-of-order samples and newer samples. No RTDB emulator concurrency or device replay run. |
| B12 · P1 | Isolated socket sends per subscriber, bounded send and close times, and made cleanup idempotent. | Fan-out regression passed with one failed peer, another passenger on the same bus and a peer on a different bus. |
| B19 · P1 | Applied manifest-compatible updates to both npm lockfiles. | The frontend fell from 39 to 15 affected packages (4 high, 11 moderate), with zero critical. The root still has four advisories, all high, with zero critical. A clean install and frontend production build passed in the staged tree. Remaining Firebase, i18next, lint/PWA tooling and Python advisories need targeted remediation and reachability review. |
| B22 · P1 | Local Compose now defaults to a browser-reachable local API and adds a private Redis service with a configurable connection URL. | Compose configuration validation passed. The Docker daemon was unavailable for container startup and login/rotation. |
| B23 · P1 | Release signing configuration is unchanged. | A stable signing key and a decision about compatibility with APKs already released using debug signing are required before changing the release configuration. |

## Checks run

- Backend `python -B -m unittest discover -s tests -v` passed all 13 tests. Pytest also passed 13 tests and 13 parameterized subtests. Use `backend/requirements-test.txt` to install the test dependencies. The test suite substitutes external services and does not start the production background worker.
- The frontend production build passed with both the original installed tree and a clean install of the updated frontend lockfile. Lint still reports five errors and four warnings and application type checking still reports the seven existing unused-declaration errors from B21.
- Both Flutter analyzers passed. Both widget suites stopped before assertions at the existing objective_c native-assets hook, which splits the SDK path at the space in the workspace name.
- Git diff whitespace checks, Compose configuration validation and workflow YAML validation passed.

## Modified areas

Backend routes, shared authorization and location services, JWT and revocation helpers, the user response projection, Docker exclusions and regression tests. The React changes are limited to auth requests/state and the CSV uploader. The driver app changes are limited to authenticated feedback, incident and SOS requests. Deployment configuration changes are confined to Compose and passenger release URL wiring.

The pre-existing Gradle wrapper edit was preserved. No production data was used and no commit, push or deployment was made.
