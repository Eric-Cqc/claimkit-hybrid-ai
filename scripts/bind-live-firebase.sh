#!/usr/bin/env bash
set -euo pipefail
# Bind public Firebase Web & reCAPTCHA site keys from .env.local to GitHub Pages (never uploads debug tokens or secrets)
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${1:-$REPO_DIR/.env.local}"
GH_REPO="${GH_REPO:-Eric-Cqc/claimkit-hybrid-ai}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Copy .env.example to .env.local and fill your Firebase Web config + reCAPTCHA site key first." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

for key in VITE_FIREBASE_API_KEY VITE_FIREBASE_PROJECT_ID VITE_FIREBASE_APP_ID; do
  if [[ -z "${!key:-}" ]]; then
    echo "Required variable $key is empty in $ENV_FILE" >&2
    exit 1
  fi
done

if [[ -z "${VITE_RECAPTCHA_ENTERPRISE_SITE_KEY:-}" && -z "${VITE_RECAPTCHA_SITE_KEY:-}" ]]; then
  echo "Set either VITE_RECAPTCHA_ENTERPRISE_SITE_KEY or VITE_RECAPTCHA_SITE_KEY in $ENV_FILE" >&2
  exit 1
fi

for key in VITE_FIREBASE_API_KEY VITE_FIREBASE_AUTH_DOMAIN VITE_FIREBASE_PROJECT_ID VITE_FIREBASE_APP_ID VITE_RECAPTCHA_ENTERPRISE_SITE_KEY VITE_RECAPTCHA_SITE_KEY; do
  val="${!key:-}"
  if [[ -n "$val" ]]; then
    printf '%s' "$val" | gh variable set "$key" -R "$GH_REPO"
    echo "Synced public client variable $key to $GH_REPO"
  fi
done

gh workflow run pages.yml -R "$GH_REPO"
echo "Triggered GitHub Pages rebuild on $GH_REPO with live Firebase AI Logic + App Check configuration."
