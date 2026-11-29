#!/usr/bin/env bash
set -euo pipefail
REPO_NAME="${1:-claimkit-hybrid-ai}"
echo "Publishing clean ClaimKit repository to Eric-Cqc/$REPO_NAME ..."
cd "$(dirname "$0")/.."
if [ ! -d .git ]; then
  git init -b main
  git add -A
  git commit -m "feat: ClaimKit v5 offline-first Hybrid AI evidence desk (Firebase AI Logic + App Check)"
fi
gh repo create "Eric-Cqc/$REPO_NAME" --public --source=. --remote=origin --push \
  --description "Offline-first home incident evidence desk with privacy-guarded Hybrid AI (Firebase AI Logic + Gemini Nano + App Check)"
gh repo edit "Eric-Cqc/$REPO_NAME" --add-topic firebase --add-topic hybrid-ai --add-topic gemini-nano --add-topic pwa
echo "Published: https://github.com/Eric-Cqc/$REPO_NAME"
