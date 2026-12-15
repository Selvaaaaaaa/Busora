# Busora release decision · 15 December 2026

**NOT READY.** Local application regressions PASS. Android builds and controlled hosted integration are BLOCKED. Physical acceptance is NOT TESTED. No release, live sign-in or production database activity was performed. See [test evidence](BUSORA_DEBUG_REPORT.md) and [device checklist](BUSORA_DEVICE_TESTS.md).

## Local follow-up on main at f610209

**HOLD.** The [latest local checks and owner checklist](BUSORA_DEBUG_REPORT.md) cover the working tree after the review. The remote results for earlier commits do not verify these changes. Confirm isolated accounts and endpoints before hosted testing. Physical GPS, SOS, real email delivery, Android signatures and fresh CI remain outstanding. No deployment is authorized by this report.

## Historical verification branch and CI

Local branch `codex/phase-4-verification` starts at `4230e6a`, an ancestor of local main `dfcd47a`. The newer main README remains on main. The working driver wrapper already uses the same Gradle 9.7.1 distribution as main, with a different generated timestamp. Keep that pre-existing local change out of this commit. No new commit exists yet.

**BLOCKED pending confirmation and approval.** The local Vercel configuration disables Git deployments for `codex/phase-4-verification`. Confirm the project root and deployment controls below before pushing or opening a PR. Render reports auto-deploy and PR previews off. GitHub workflow guards do not control third-party Git integrations. After approval only, from the repository root run the following PowerShell commands. Stop if status shows unrelated staged files, a command fails or origin/main has diverged unexpectedly.

```powershell
git status --short --branch
git fetch origin main
git log --oneline HEAD..origin/main
git diff --cached --name-only
git add -- .github/workflows/ci.yml .github/workflows/keep-alive.yml .github/scripts/build-signed-apk.sh .gitignore
git add -- scripts/test-passenger-browser.ps1 BUSORA_DEVICE_TESTS.md BUSORA_DEBUG_REPORT.md BUSORA_RELEASE_READINESS.md
git add -- driver_app/lib/services/session_service.dart driver_app/test/session_renewal_test.dart
git add -- user_app/lib/networking/dio_client.dart user_app/lib/repositories/auth_repository.dart user_app/lib/repositories/token_storage.dart user_app/test/browser_session_test.dart
git add -- package.json package-lock.json frontend/package.json frontend/package-lock.json
git add -- frontend/vercel.json frontend/vercel.staging.example.json
git diff --cached --check
git diff --cached --stat
git diff --cached
git commit -m "Isolate Busora verification deployments and gate signed Android releases"
git push --set-upstream origin codex/phase-4-verification
```

**Important:** main contains the driver wrapper update, while this branch tip predates it. A normal GitHub PR checks the merged result. Verify that the tested merge tree contains 9.7.1 before accepting results. Do not manually dispatch a release on main to test the branch. With separate approval, open a draft PR into main and require successful Frontend, Backend, Driver App and User App jobs on the latest SHA. Both release jobs must be skipped and no deployment should be created. Confirm logs show actual test counts, Chrome assertions, both APK builds, passenger web artifact and no silent skips. Inspect changed files and PR conflict resolution before any merge. Protect main and require review for workflow changes.

**PASS locally** for both workflows under actionlint 1.7.12 and 12 simulated selection cases. **NOT TESTED** on hosted runners with these edits. The last [main run](https://github.com/Selvaaaaaaa/Busora/actions/runs/49343463917) was **FAIL** for both mobile analyzers. Previous green frontend/backend jobs could hide failures.

- CI uses Node 24 with frontend npm lock cache, Python 3.11 with both requirements files as pip cache inputs, Java 21 with Gradle cache, and Flutter 3.41.4 with enforced Pub locks. Cache hits are NOT TESTED. Python requirements are not fully pinned. Check clean installation and resolved packages in CI. No new CI variables are required.
- PRs and verification-branch dispatches build with an invalid test destination and upload explicitly named debug-signed verification artifacts. No PR step receives signing credentials. Push builds on main use changed mobile paths. Manual dispatch honors each app checkbox, both selected by default. Only main may sign and publish. An APK enters the release artifact path only after signing and signature verification succeeds. Every release depends on all four jobs succeeding. Ordinary jobs have read-only contents access, only release jobs get contents write. The separate 14-minute/manual health ping has no repository permissions and checks HTTP failure. It was not run against live infrastructure.
- Configure repository Actions secret `API_BASE_URL` as the intended public HTTPS origin plus `/api`, without embedded credentials. For each of `DRIVER_ANDROID_` and `USER_ANDROID_`, configure `KEYSTORE_BASE64`, `STORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. Do not paste secrets in commits, logs or chat. Repository secret presence is unverified. Restrict write access to trusted maintainers. Require separate review of any workflow changes before exposing secrets. Release jobs publish GitHub assets, so protect main before merging.

## Android verification

| App | ID and version from source and old output metadata | Existing local file | Size in bytes | Result |
|---|---|---|---:|---|
| Driver | com.example.Busora · 1.0.0+1 | driver_app/build/app/outputs/flutter-apk/app-release.apk | 52,254,320 | FAIL for distribution, 15 March 2026 |
| Passenger | com.example.flutter_app · 1.0.0+1 | user_app/build/app/outputs/flutter-apk/app-release.apk | 54,792,264 | FAIL for distribution, 17 March 2026 |

The cached Android apksig 8.11.1 verifier confirmed valid v2 signatures with Android Debug subjects on both old files. These APKs predate the fixes. **BLOCKED** for new signed APKs and SDK apksigner verification. No local signing environment or SDK was found. Do not distribute existing files or treat them as current builds.

**PASS** for source declarations of Internet access in both apps, driver coarse/fine/background location, foreground service and location type, notification permission and foreground mode with boot auto-start disabled. The passenger manifest has Internet access and no background tracker. No explicit cleartext opt-in was seen. Inspect final merged manifests and enforce HTTPS/WSS on device. **NOT TESTED** for effective permissions, including exported plugin service and receivers. Review whether external invocation is required and confirm receiver restrictions before shipping. Review camera, legacy storage and phone-state access against actual usage. Driver AGP 8.9.1 with Gradle 9.7.1 and passenger AGP 8.11.1 with Gradle 8.14 still require runner builds. Preserve wrapper edits. Do not infer compatibility from lint alone.

Both Gradle files require all four environment inputs if any is set. Without inputs the local release fallback uses debug signing. Git ignores key properties and common keystore extensions. No matching credentials were tracked by name. This is not a historical secret scan.

### Windows signing runbook

1. Confirm each existing application ID, Play signing enrollment, authorized upload/release certificate fingerprint and next version code. Keep existing IDs for upgrades. Both current codes are 1. Use an approved higher code per app before distribution. A differently signed debug install cannot receive a normal in-place production update. Test migration on a spare device and plan a supported reinstall with user data safeguards if necessary. Do not uninstall users' apps automatically.
2. Install Android Studio SDK Platform and Build Tools required by Flutter, platform-tools, approved Java 21 and Flutter 3.41.4. Run `flutter doctor -v` and review Android licenses. Obtain the existing authorized keystore through the credential owner. If no key exists, stop for a signing decision. Never generate a replacement as part of verification.
3. Use a dedicated PowerShell 7 process from the repository root. Run once per app with its own existing key. Do not use a transcript or print environment values. This uses process-only environment variables, necessary for the current Gradle configuration. Use an isolated staging endpoint for acceptance and a separately approved release endpoint for production.

```powershell
$ErrorActionPreference = 'Stop'
$app = Read-Host 'App directory (driver_app or user_app)'
if ($app -notin 'driver_app','user_app') { throw 'Invalid app' }
$api = (Read-Host 'Approved HTTPS API URL ending in /api').TrimEnd('/')
if ($api -notmatch '^https://[a-zA-Z0-9.-]+/api$') { throw 'Check API destination' }
$code = [int](Read-Host 'Approved next version code')
if ($code -le 1) { throw 'Use an approved higher code' }
$env:ANDROID_HOME = (Resolve-Path -LiteralPath (Read-Host 'Android SDK directory')).Path
$tools = Get-ChildItem "$env:ANDROID_HOME\build-tools" -Directory |
  Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
  Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
$signer = Join-Path $tools.FullName 'apksigner.bat'
if (!(Test-Path -LiteralPath $signer)) { throw 'Install SDK Build Tools' }
Push-Location $app
try {
  flutter pub get --enforce-lockfile
  if ($LASTEXITCODE) { throw 'Dependency failure' }
  $env:BUSORA_ANDROID_KEYSTORE = (Resolve-Path -LiteralPath (Read-Host 'Existing keystore outside repo')).Path
  $env:BUSORA_ANDROID_KEY_ALIAS = Read-Host 'Existing alias' -MaskInput
  $env:BUSORA_ANDROID_STORE_PASSWORD = Read-Host 'Store password' -MaskInput
  $env:BUSORA_ANDROID_KEY_PASSWORD = Read-Host 'Key password' -MaskInput
  foreach ($field in 'KEYSTORE','KEY_ALIAS','STORE_PASSWORD','KEY_PASSWORD') {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable("BUSORA_ANDROID_$field"))) { throw 'Missing signing input' }
  }
  flutter build apk --release --no-pub "--build-number=$code" "--dart-define=API_BASE_URL=$api"
  if ($LASTEXITCODE) { throw 'Build failed' }
  $apk = 'build/app/outputs/flutter-apk/app-release.apk'
  $result = & $signer verify --verbose --print-certs $apk
  if ($LASTEXITCODE -or ($result -match 'CN=Android Debug')) { throw 'Invalid or debug signer' }
  $expected = (Read-Host 'Previously approved signer SHA256 hex').Replace(':','').Trim()
  if ($expected -notmatch '^[a-fA-F0-9]{64}$' -or !($result -match "certificate SHA-256 digest: $expected$")) { throw 'Signer mismatch' }
  Get-Item $apk | Select-Object FullName,Length
  Get-FileHash $apk -Algorithm SHA256
  & (Join-Path $tools.FullName 'aapt.exe') dump badging $apk | Select-String '^package:|^uses-permission:'
  if ($LASTEXITCODE) { throw 'Manifest inspection failed' }
} finally {
  foreach ($field in 'KEYSTORE','KEY_ALIAS','STORE_PASSWORD','KEY_PASSWORD') {
    [Environment]::SetEnvironmentVariable("BUSORA_ANDROID_$field", $null, 'Process')
  }
  Pop-Location
}
```

Compare the resulting package name, version, signer and file hash against the approved release record. Archive only approved artifacts and redacted verification output. CI reads version codes from pubspec, so update and review them before publishing. CI checks for valid signatures and a debug subject, while the independent approved fingerprint comparison is still required. See [Android apksigner](https://developer.android.com/tools/apksigner) and [GitHub workflow permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions).

## Hosted integration and migration

**BLOCKED.** Read-only metadata identified Vercel project `busora` (Vite, Node 24.x, latest production deployment from main) and Render service `Busora` (Python, root `backend`, main, auto-deploy and PR previews off). Vercel returned shared Preview and Production environment scopes and an earlier Phase 2 preview. The project root and effective branch exclusion still need confirmation. No Firebase rules or hosting configuration were found under version control. No live Firebase reads or writes were made.

### Confirm the verification-branch exclusion

1. Open Vercel → `busora` → **Settings → Build and Deployment → Root Directory**. Confirm it reads `frontend`. In the **Git** settings, confirm the linked repo is `Selvaaaaaaa/Busora`. Confirm `main` remains the production branch and review any deploy hooks or overrides that could bypass ordinary Git deployment settings.
2. With that root, the branch commit's `frontend/vercel.json` supplies the exact `git.deploymentEnabled` exclusion. Vercel documents that unspecified branches remain enabled by default. The existing production rewrite and SPA fallback are preserved. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration)
3. If the project uses another root or the repo rule cannot be relied on, use an approved dashboard guard instead. Open **Settings → Git → Ignored Build Step**, choose **Custom**, and use the command below if there is no existing custom policy. Some dashboard layouts place this control under **Build and Deployment**. If a command already exists, put `if [ "$VERCEL_GIT_COMMIT_REF" = "codex/phase-4-verification" ]; then exit 0; fi` ahead of the existing logic. Preserve the old logic for every other branch. Save only after approval and confirm the saved configuration. A skipped entry can still appear in Vercel. Use settings inspection for confirmation and avoid a test deployment. [Vercel Ignored Build Step](https://vercel.com/kb/guide/how-do-i-use-the-ignored-build-step-field-on-vercel)

```sh
if [ "$VERCEL_GIT_COMMIT_REF" = "codex/phase-4-verification" ]; then
  exit 0
fi
exit 1
```

### Isolation gate before any networked testing

1. Obtain explicit staging approval and a separate Vercel project, Render service, Firebase project, Redis instance and mail sandbox. Use project-scoped deploy roles only. Disable automatic deploys and inherited production variables. Use synthetic users, buses, assignments, stops and trips. Do not clone production data or import production service accounts. Do not run the backend from a checkout containing a real backend/.env or serviceAccountKey.json. The app loads .env automatically and starts a cleanup task at startup.
2. Maintain an independently reviewed allowlist of exact staging domains, Firebase project ID, database hostname, storage bucket, Redis endpoint, SMTP server and sender. Block build and launch on missing or mismatched values. Restrict egress and credentials to these targets. The service account must have no production IAM roles. Resolve any unsupported isolation control before staging. Do not test isolation by probing production.
3. Use `frontend/vercel.staging.example.json` as `frontend/vercel.json` only in a separate staging build context. Its placeholder auth host is deliberately non-resolving and Git-triggered deployments are disabled. Replace the first destination with the allowlisted `https://<stage-api>/api/auth/:path*` and keep it before the SPA fallback. Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` to the same staging backend and supply staging-only Firebase variables. The production rewrite directs auth to the live Render backend independently of these variables. Build Flutter with explicit staging API_BASE_URL because the driver's fallback also points at live Render. Use the staged `/api/health` route for checks.
4. Review the resolved configuration and compiled assets offline for unexpected production destinations, test with a fresh browser profile, and allow only staging origins in test network policy. If a production endpoint is detected, stop immediately, isolate the build and investigate. Never open an unverified preview with live credentials.

### Required controls and evidence

All checks below are **NOT TESTED** on hosted staging. Require a dated result and redacted evidence for every item.

| Area | Setup and permissions | Acceptance evidence |
|---|---|---|
| Render | Deploy approved SHA from backend, install requirements, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Use `ENV=production` for HTTPS behavior inside the isolated staging service. Set `ALLOWED_ORIGINS` to exact HTTPS web origins. Leave `ALLOWED_ORIGIN_REGEX` unset. Use a staging-only high-entropy `SECRET_KEY` of at least 32 random bytes for HS256, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `ADMIN_EMAIL` and TLS `REDIS_URL`. | Configure GET `/api/health` and require 200 with status ok, no redirect loop. Test Redis connection, expiry, revocation, concurrent rotation and API authorization separately. Health alone does not exercise these services. |
| Firebase | Store backend-only `FIREBASE_KEY` as single-line JSON, `FIREBASE_DATABASE_URL` and `FIREBASE_STORAGE_BUCKET`. Match project_id to the allowlist. Grant minimum dedicated Firestore, Realtime Database and Storage rights. Configure test Firebase Auth providers and authorized domains. Validate rules in emulators first. | Confirm allowed reads and required uploads, denial of private cross-account access and direct location writes, and server-side driver assignment. Backend Admin calls require application authorization independently of client rules. Verify Firestore transaction races with disposable accounts. |
| React | Vercel root frontend, `VITE_API_BASE_URL=https://<stage-api>/api`, `VITE_WS_BASE_URL=wss://<stage-api>`, `VITE_BUS_ACTIVE_THRESHOLD_MS` and `VITE_TRACKING_DEBUG=false`. Set staging public `VITE_FIREBASE_` values for API_KEY, APP_ID, AUTH_DOMAIN, DATABASE_URL, MESSAGING_SENDER_ID, PROJECT_ID and STORAGE_BUCKET. Never put private keys in public build variables. | Confirm Vercel build sets VERCEL=1 and all browser auth requests use the page origin. Retest with third-party cookies blocked. Verify frontend API and WSS hosts in the network panel without exporting credentials. |
| Flutter | Build both APKs with explicit staging API_BASE_URL and passenger WS_BASE_URL when overriding inference. For passenger web add `--dart-define=SAME_ORIGIN_AUTH=true`, package the matching Vercel rewrite and test the actual deployed bundle. | Login and registration omit usable refresh tokens in web JSON. Refresh cookie is Secure, HttpOnly, SameSite=Lax, scoped to /api/auth. CSRF cookie is readable at /, header matches on refresh/logout. Absent or mismatched header is rejected. Rotation works, logout clears cookies and prevents reuse. |
| OTP and 2FA | Mail sandbox with `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SENDER`, `EMAIL_PASSWORD` and test-only recipient allowlist. Block real SMS and notification delivery. Use provider sandbox credentials if testing optional messaging. | Verify real test inbox delivery, resend cooldown, wrong/expired/replayed OTP denial, proof reuse denial, 2FA before tokens and reset invalidating existing access and refresh. |
| Live fleet | HTTPS POST `/api/bus-locations-realtime/update` from assigned driver, WSS `/ws/bus-location/{bus_id}` from passengers. Permit socket upgrades. Use independent test accounts and a staging clock. | Fresh ordered positions, assigned writer only, subscription-only passenger sockets, reconnect and expiry while moving. Record redacted request latency, status, reconnect and stale age. Execute [all device cases](BUSORA_DEVICE_TESTS.md). |
| Maps and logging | Inspected passenger and React map views use OpenStreetMap tiles. No embedded Google Maps SDK integration was confirmed. If a Google-backed deployment is required, obtain a separate restricted test project, API enablement, quota and app/referrer restrictions first. | Verify tile attribution, load, coordinates, stop order, ETA and permitted fallback. Google Maps remains NOT TESTED. Restrict staging logs and retention, redact coordinates, account data, bearer/cookie headers, codes, tokens and key material. Monitor 4xx, 5xx, refresh failures, socket loss and GPS age. |

### Production change and rollback

**BLOCKED** until CI, approved signing identity and version upgrades, isolated end-to-end tests, physical acceptance and explicit release approval are recorded. Preserve previous artifact hashes, configuration versions and a known safe rollback build. Test recovery in staging first.

- Coordinate backend, React and mobile releases. Require updated clients for one-time registration proof and opted-in email 2FA. Existing JWTs without required claims and legacy driver preferences require a fresh sign-in. Clear stale client sessions through supported logout and update flows. Do not interrupt active journeys. Arrange a supervised cutover between trips, user notice, forced minimum version or distribution controls, and support for users changing signer.
- Require independent approval before merging because a push to main can publish APKs and trigger external integrations. Verify real deploy hooks, production-only credentials and Firebase rules with authorized owners. Monitor sign-in failures, message delivery, GPS gaps, session refresh and error rates during gradual rollout. Stop on cross-account access, incorrect destinations, repeated refresh failures, unexplained tracking loss, wrong signing identity or unacceptable errors.
- Freeze publication, disable affected entry points, restore last compatible secure web/API versions and configuration together, then retest health and a synthetic session. Never restore known insecure authentication or bypass proof/2FA. If no safe previous build exists, keep the affected flow unavailable and ship a reviewed forward fix. Halt mobile rollout and distribute a corrected build with the same authorized signer and higher code. Revoke affected sessions and rotate exposed credentials through their owner. No automatic database rollback or destructive reset. Preserve sanitized evidence and obtain approval before resuming.

### Owner decisions in order

1. Confirm isolation of branch deployments and approve the reviewed commit and push when desired.
2. Provide isolated staging projects, scoped access and test mailboxes, then approve a staging deployment separately.
3. Confirm existing Android signing identities, release IDs, version codes and distribution policy. Configure secrets directly through the approved secret manager. Supply test devices and coordinate the route trial.
4. Review green CI, hosted evidence, update compatibility, device records and rollback rehearsal before deciding on merge or production release.
