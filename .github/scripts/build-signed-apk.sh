#!/usr/bin/env bash
set -euo pipefail

API_BASE_URL="${API_BASE_URL%/}"
if [[ ! "$API_BASE_URL" =~ ^https://[[:alnum:].-]+(:[0-9]+)?(/[[:alnum:]_.-]+)*/api$ ]]; then
  echo "::error::API_BASE_URL must be an HTTPS URL ending in /api"
  exit 1
fi

# Both apps support a local debug fallback. Never use it for publication.
for name in BUSORA_ANDROID_{KEYSTORE_BASE64,STORE_PASSWORD,KEY_ALIAS,KEY_PASSWORD}; do
  if [[ -z "${!name:-}" ]]; then
    echo "::error::Missing release signing input $name"
    exit 1
  fi
done

umask 077
BUSORA_ANDROID_KEYSTORE=$(mktemp "$RUNNER_TEMP/busora.XXXXXXXX")
export BUSORA_ANDROID_KEYSTORE
trap 'rm -f -- "$BUSORA_ANDROID_KEYSTORE"' EXIT
printf '%s' "$BUSORA_ANDROID_KEYSTORE_BASE64" | base64 --decode > "$BUSORA_ANDROID_KEYSTORE"
unset BUSORA_ANDROID_KEYSTORE_BASE64
flutter build apk --release --no-pub "--dart-define=API_BASE_URL=$API_BASE_URL"

# Verify the actual upload, including a guard against Gradle's local debug fallback.
signer=$(find "$ANDROID_HOME/build-tools" -name apksigner -type f | sort -V | tail -n 1)
if [[ ! -x "$signer" ]]; then
  echo "::error::Android SDK apksigner is required"
  exit 1
fi
signature=$("$signer" verify --print-certs build/app/outputs/flutter-apk/app-release.apk)
if [[ "$signature" != *"certificate SHA-256 digest:"* || "$signature" == *"CN=Android Debug"* ]]; then
  echo "::error::Missing release signer or debug certificate detected"
  exit 1
fi
