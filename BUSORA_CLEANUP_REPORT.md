# Busora — Codebase & Repository Cleanup Report (Final · Phases A–D)

**Date:** 15 December 2026  
**Scope:** Full repository cleanup, dependency trimming, documentation consolidation, regression verification, and final size/security audit.  
**Git Status Policy:** No `git reset`, `git clean`, commit, push, merge, deployment, or history rewrite was performed. All pre-existing user modifications, deletions, and untracked staging/CI changes remain preserved.

---

## 1. Executive Summary & Disk Space Measurements

> **Git Repository vs. Local Working Directory:** The `.git/` object database stores tracked history only (**35.51 MB**), whereas the bulk of local disk usage came from untracked/gitignored build outputs, caches, `node_modules/`, and the local Flutter 3.41.4 SDK (`flutter/`, **2,338.53 MB**, preserved).

| Measurement Point | `.git/` Size | Working Tree (excl. `.git/`) | Total Local Dir (incl. `.git/`) |
|---|---:|---:|---:|
| **Before cleanup (Phase A baseline)** | 35.51 MB (37,234,458 B) | 6,617.48 MB (6,938,915,563 B) | 6,652.98 MB (6,976,150,021 B) |
| **Immediately after cleanup (Phase B)** | 35.51 MB (37,234,458 B) | 2,643.45 MB (2,771,861,621 B) | 2,678.96 MB (2,809,096,079 B) |
| **After regression testing (Phase C)** | 35.51 MB (37,233,614 B) | 2,932.67 MB (3,075,123,157 B) | 2,968.17 MB (3,112,356,771 B) |

- **Actual disk space recovered immediately after Phase B:** **3,974.03 MB (~3.88 GB)** across removed build artifacts, caches, root `node_modules/`, 70 pruned frontend npm packages, and dead files.
- **Net disk space recovered after Phase C regression testing:** **3,684.81 MB (~3.60 GB)** (Phase C regenerated `driver_app/.dart_tool/`, `user_app/.dart_tool/`, `user_app/build/web/`, `frontend/dist/`, and Python `__pycache__`/`.pytest_cache/` totaling 289.22 MB).

---

## 2. Files, Folders, and Dependencies Removed (Phase B)

Every deletion target was verified prior to removal to reside inside `P:\CodeVerse\Projects Space\Busora` and not be a symbolic link or NTFS junction pointing outside the repository.

### 2.1 Confirmed Unused Files & Dead Code Removed

- `frontend/build_log.txt` (362 B) — tracked leftover Vite build log.
- `frontend/buses.json` (1,068 B) — tracked 2025 HTTP dump containing a `device_secret` field (see Section 5 for security findings).
- `backend/app/ai/` (9 orphaned `.pyc` files in `__pycache__/`, 41,202 B) — no `.py` source files or imports existed.
- `driver_app/DEPLOYMENT_GUIDE.md` (0 B) — empty Markdown file.
- `driver_app/Docs/DEPLOYMENT_GUIDE.md` (1,010 B) — duplicate deployment guide consolidated into `driver_app/README.md`.
- `driver_app/lib/services/offline_service.dart` (748 B) — obsolete `OfflineService` removed along with its unused import/provider registration in `driver_app/lib/main.dart`.
- `.github/java-upgrade/` (4 files, 1,916 B) — leftover local IDE/agent upgrade logs and hooks.
- `.github/modernize/` (8 files, 19,233 B) — leftover local Copilot Modernize runtime telemetry/hook files.
- `.vscode/c_cpp_properties.json` & `.vscode/launch.json` (2 files, 963 B) — unrelated C/C++ MinGW/GDB configs (`/.vscode/settings.json` preserved).

### 2.2 Empty Folders Removed

- `frontend/public/locales/` (`en/`, `ta/`)
- `frontend/src/components/3D/`
- `frontend/src/components/Reward/`
- `driver_app/lib/models/`

### 2.3 Generated Artifacts & Caches Removed

- `driver_app/build/` (1,946.13 MB, 7,847 files — including 4 obsolete debug/debug-signed APKs: `app-debug.apk` ×2 and `app-release.apk` ×2)
- `driver_app/.dart_tool/` (243.32 MB, 301 files)
- `driver_app/android/.gradle/` (0.37 MB, 28 files), `driver_app/android/build/` (0.13 MB, 1 file), `driver_app/android/.kotlin/` (0.19 MB, 10 error logs)
- `user_app/build/` (994.80 MB, 6,738 files — including 2 obsolete debug-signed APKs: `app-release.apk` ×2)
- `user_app/.dart_tool/` (471.96 MB, 232 files)
- `user_app/android/.gradle/` (8.52 MB, 16 files), `user_app/android/.kotlin/` (0.02 MB, 1 error log)
- `user_app/.idea/` (5 files, 4,130 B), `user_app/flutter_app.iml` (859 B), `user_app/android/flutter_app_android.iml` (1,630 B)
- `frontend/dist/` (5.52 MB, 71 files)
- `backend/.pytest_cache/` (2,343 B) and `backend/**/__pycache__/` (0.79 MB, 153 files)
- Root `node_modules/` (129.02 MB, 9,322 files — root `package.json` & `package-lock.json` preserved)
- Transient `build/.last_build_id` (32 B) created at root during Phase C Flutter tooling execution (removed after Phase C).

### 2.4 Dependencies Removed

| Target Manifest | Removed Packages | Lockfile / Transitive Impact |
|---|---|---|
| `frontend/package.json` | `clsx`, `date-fns`, `react-transition-group`, `zustand` | Updated `frontend/package-lock.json` via `npm uninstall --ignore-scripts`; removed 70 packages (direct + unshared transitive) without upgrading unrelated dependencies. |
| `backend/requirements.txt` | `passlib` | Verified zero imports in `backend/`; `bcrypt` is used directly in `backend/app/utils/auth.py`. |

---

## 3. Files Modified (Phase B)

- `driver_app/lib/main.dart`: Removed unused `OfflineService` import and `ChangeNotifierProvider(create: (_) => OfflineService())`; GPS recovery, background service initialization, and session renewal wiring untouched.
- `driver_app/README.md`: Consolidated deployment prerequisites, `--dart-define=API_BASE_URL` guidance, Android/iOS release build notes, and corrected repository URL (`https://github.com/Selvaaaaaaa/Busora.git`).
- `driver_app/Docs/JUDGE_QNA.md`: Retained all hackathon Q&A content; replaced the verbatim duplicate `# Deployment Guide` section (which referenced the outdated `Arya182-ui/Busora.git` URL) with a link to `../README.md`.
- `backend/requirements.txt`: Removed `passlib` (kept `brotli-asgi` and all other packages).
- `frontend/package.json` & `frontend/package-lock.json`: Removed `clsx`, `date-fns`, `react-transition-group`, `zustand`.
- `.gitignore`: Added `**/*.log`, `**/build_log.txt`, `**/.pytest_cache/`, `**/.kotlin/`, `.github/java-upgrade/`, `.github/modernize/`.

---

## 4. Phase C — Regression Verification Results & Baseline Comparison

> **Baseline:** Latest recorded local verification in `BUSORA_DEBUG_REPORT.md` (Phase 4 & Phase 6) reported: Backend `20 passed, 28 subtests passed`, Frontend ESLint/both `tsc`/build/staging PASS, npm audit `0`, `pip-audit` `0`, Driver `flutter analyze` clean + `7` tests PASS, Passenger `flutter analyze` clean + `1` VM test PASS + `1` Chrome test PASS + web build PASS, Storage emulator PASS.

| Check | Status | Actual Output & Comparison vs. Baseline |
|---|---|---|
| **Backend syntax & regressions** | **PASS** | `python -B -m compileall -q app tests` clean; `python -B -m pytest -v tests` (using Temp `pytest` + `fakeredis` deps) **20 passed, 28 subtests passed** in 1.82s (26 expected framework/test-key warnings). Matches baseline (`20 / 28`). *(Note: running `unittest discover` without `fakeredis` on `PYTHONPATH` fails only on `test_release_blockers` import; with `fakeredis` on `PYTHONPATH`, all 20 tests pass.)* |
| **Frontend ESLint** | **PASS** | `npm run lint` exited 0 (0 errors, 0 warnings). Matches baseline. |
| **TypeScript (`tsconfig.app.json` & `tsconfig.node.json`)** | **PASS** | Both `tsc --noEmit` runs exited 0. Confirms no broken references from removed npm packages or previously deleted user files. Matches baseline. |
| **Frontend production build** | **PASS** | `npm run build` (Vite 7.3.8) transformed **2,423 modules** in 5.42s; PWA generated **69 precache entries** (`1716.60 KiB`). (Prior baseline had 72 entries before user deleted `bus.glb` & `locales/*.json`.) |
| **Frontend staging test & isolated staging build** | **PASS** | `node scripts/staging.test.mjs` **1/1 passed**; isolated temp staging `scripts/staging.mjs check` + `scripts/staging.mjs build` built **2,423 modules** and **69 precache entries** cleanly without modifying `frontend/vercel.json`. Matches baseline. |
| **Driver Flutter analysis & tests** | **PASS** | `flutter pub get --enforce-lockfile` + `flutter analyze --no-pub` **No issues found**; `flutter test --no-pub --dart-define=API_BASE_URL=http://127.0.0.1:18991/api` (via temporary no-space junction for Windows `objective_c` hook) **7/7 passed** (6 `session_renewal_test.dart` + 1 `widget_test.dart`). Matches baseline (`7/7`). |
| **Passenger Flutter analysis & VM test** | **PASS** | `flutter pub get --enforce-lockfile` + `flutter analyze --no-pub` **No issues found**; `test/widget_test.dart` (via temporary no-space junction) **1/1 passed**. Matches baseline (`1/1`). |
| **Passenger Chrome browser test** | **PASS** | `scripts/test-passenger-browser.ps1` via temporary no-space junction passed **1/1** (`browser uses first-party auth and never saves a refresh token`). *(Confirmed Windows caveat: invoking directly from a path containing spaces fails in Flutter 3.41.4's `objective_c` native-assets hook before Dart runs.)* Matches baseline. |
| **Passenger Flutter web production build** | **PASS** | `flutter build web --release --no-pub --dart-define=SAME_ORIGIN_AUTH=true --dart-define=API_BASE_URL=https://example.invalid/api` built `user_app/build/web` in 69.8s (existing `flutter_secure_storage_web` Wasm dry-run warnings remain). Matches baseline. |
| **GitHub Actions & script validation** | **PASS** | `yaml.safe_load` verified `.github/workflows/ci.yml` (6 jobs) and `.github/workflows/keep-alive.yml` (`ping` job); `bash -n .github/scripts/build-signed-apk.sh` passed. *(`actionlint` binary is not installed locally.)* |
| **npm security audit** | **PASS** | `frontend` `npm audit`: **0 vulnerabilities** across 651 packages; root `npm audit --package-lock-only`: **0 vulnerabilities**. Matches baseline. |
| **Python dependency security audit** | **PASS** *(requirements)* / **WARN** *(local site-packages)* | `pip_audit -r backend/requirements.txt`: **No known vulnerabilities found**. Running `pip_audit` against the global Python 3.14 `site-packages` on this machine still flags 4 pre-existing uncleaned global packages (`dnspython 2.9.1`, `ecdsa 0.19.2`, `python-jose 3.5.0`) left over from before Phase 2 removed `python-jose` and pinned `dnspython>=2.9.2`. |
| **Staging isolation validation** | **PASS** | `python -B -m app.staging --check` with synthetic staging allowlist/env exited 0 (`Staging backend configuration passed.`). Matches baseline. |
| **Firebase Storage emulator test** | **PASS** | `firebase.cmd emulators:exec --config staging/firebase.json --project demo-busora-staging --only storage "node frontend/scripts/storage-emulator-smoke.mjs"` exited 0 (`Local storage emulator passed owner upload, readback and cross-user denial.`). Matches baseline. |

---

## 5. Security Findings & Root Package Investigation

1. **`frontend/buses.json` (`device_secret` finding):**
   - **Origin & Status:** Committed in `first commit` (`72f1743e`, 7 Feb 2026) as a captured HTTP 200 JSON response from a local `uvicorn` server dated `Fri, 05 Sep 2025`, referencing `busNumber` `BUS101`, route `Campus to City Center`, and sample driver phone `9876543210`. `device_secret` has **zero** references in the current `backend/app/` codebase.
   - **Assessment:** It appears to be historical/synthetic seed data from an older prototype schema, **but because its active status in external/Firestore documents cannot be established from static repository files alone**, rotate or purge any `device_secret` field on `BUS101` in Firestore/RTDB if that document still exists in any environment.
   - **Git History Note:** Deleting `frontend/buses.json` from the working tree removes it going forward, **but its contents remain in Git commit `72f1743e`**. Git history was NOT rewritten (separate approval required if BFG/`git filter-repo` history scrubbing is desired).
2. **Root `@selvaaaaaaa/busora` (`package.json` & `package-lock.json`):**
   - **Investigation:** Created in `first commit` (`72f1743e`) as generic `npm init` metadata referencing the older GitHub URL `https://github.com/Selvaaaaaaa/Bus` and a non-existent `"main": "index.js"`, with `"test": "echo \"Error: no test specified\" && exit 1"`. No CI workflow, Docker build, deployment config, or subproject script publishes or imports `@selvaaaaaaa/busora`. Its only active role in recent commits (`40f45cf`) has been maintaining root `npm audit` = 0 (`firebase` override). Root `node_modules/` was removed; `package.json` and `package-lock.json` remain preserved per your instruction.

---

## 6. Remaining Cleanup Candidates & Blockers

### Remaining Candidates (Preserved by Policy / Pending Separate Decision)
- `driver_app/android/app/src/main/ic_launcher-playstore.png` (512×512 PNG, 18,580 B) — preserved for potential Google Play Store listing asset use.
- Root `package.json` (716 B) & `package-lock.json` (42,230 B) — preserved per your instruction.
- `driver_app/Docs/JUDGE_QNA.md` (1,666 B after removing duplicate guide) — preserved for historical/presentation purposes.
- `brotli-asgi` in `backend/requirements.txt` & `cupertino_icons` in Flutter `pubspec.yaml` files — preserved per your instruction.
- `driver_app/{linux,macos,windows,web}/` platform scaffolds & `frontend/src/components/{Lost and Found,notification}/` naming — preserved to avoid platform/import churn.
- Newly regenerated Phase C outputs (`frontend/dist/`, `user_app/build/web/`, `driver_app/.dart_tool/`, `user_app/.dart_tool/`, `backend/**/__pycache__/`, `backend/.pytest_cache/`) — all gitignored and reproducible.

### Remaining Release / Environment Blockers (Unchanged from Baseline)
- **Hosted staging deployment & Firebase isolation:** Blocked pending dedicated Spark/Vercel/Render/Upstash/Mailtrap staging provisioning and independently reviewed `BUSORA_STAGING_ALLOWLIST`.
- **Signed Android production APKs:** No local Android SDK `apksigner` / release keystore inputs configured locally; release builds require CI secrets or the Windows signing runbook.
- **Physical device acceptance:** 19 field/device scenarios in `BUSORA_DEVICE_TESTS.md` remain untested on physical Android/iOS hardware.
- **Windows Flutter space-in-path runner:** `flutter test` on `driver_app` and `user_app` requires a no-space directory junction when the workspace path contains spaces (`Projects Space`) due to Flutter 3.41.4's `objective_c` native-assets hook.
- **Local Python 3.14 global environment:** Global `site-packages` contains stale `dnspython 2.9.1`, `ecdsa 0.19.2`, and `python-jose 3.5.0` outside the repo's `backend/requirements.txt`; creating a clean Python `venv` from `backend/requirements.txt` resolves this locally.

---

## 7. Final Repository Structure

```text
Busora/                                (2,968.17 MB total local; 35.51 MB .git)
├── .github/
│   ├── scripts/build-signed-apk.sh    (validated)
│   └── workflows/
│       ├── ci.yml                     (validated)
│       └── keep-alive.yml             (validated)
├── .vscode/settings.json              (custom IDE settings preserved)
├── backend/                           (0.48 MB; passlib & orphaned app/ai removed)
│   ├── app/                           (email_templates, models, routes, services, utils, staging.py)
│   ├── tests/                         (test_email_configuration.py, test_release_blockers.py, test_staging_configuration.py)
│   ├── Dockerfile, .dockerignore, .env*, requirements*.txt, serviceAccountKey.json
├── driver_app/                        (68.69 MB; old APKs, .dart_tool/build cleared, Docs consolidated)
│   ├── Docs/JUDGE_QNA.md
│   ├── android/                       (Gradle wrapper preserved; Play Store 512px icon preserved)
│   ├── assets/, ios/, linux/, macos/, web/, windows/
│   ├── lib/                           (OfflineService removed; session renewal & GPS intact)
│   └── test/                          (session_renewal_test.dart, widget_test.dart)
├── flutter/                           (2,338.53 MB local Flutter 3.41.4 SDK, gitignored, preserved)
├── frontend/                          (304.18 MB; 4 unused npm deps & dead files removed; dist/ rebuilt)
│   ├── public/, scripts/, src/
│   └── package.json, package-lock.json, vite.config.ts, vercel*.json, .env*
├── scripts/test-passenger-browser.ps1 (preserved)
├── staging/                           (allowlist.example.json, backend/frontend env templates, firebase.json, storage.rules)
├── user_app/                          (220.59 MB; old APKs cleared; build/web rebuilt & verified)
│   ├── android/, assets/, ios/, linux/, macos/, web/, windows/
│   └── lib/, test/
├── .env.example, .gitignore, docker-compose.yml, package.json, package-lock.json, README.md
└── BUSORA_AUDIT_REPORT.md, BUSORA_CLEANUP_REPORT.md, BUSORA_DEBUG_REPORT.md, BUSORA_DEVICE_TESTS.md, BUSORA_RELEASE_READINESS.md
```
