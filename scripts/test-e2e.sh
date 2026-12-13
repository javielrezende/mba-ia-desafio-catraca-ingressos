#!/bin/sh
# Roda os testes E2E (Playwright + Chromium) dentro da imagem oficial do Playwright,
# contra o produto já no ar (`npm run up`). No host só são necessários Docker e Node.
# Argumentos extras são repassados ao `playwright test`.
set -e

VERSION=$(node -p "require('@playwright/test/package.json').version")
exec docker run --rm --network host --ipc=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e APP_PORT="${APP_PORT:-3000}" ${E2E_BASE_URL:+-e E2E_BASE_URL="$E2E_BASE_URL"} \
  -v "$PWD":/work -w /work \
  "mcr.microsoft.com/playwright:v${VERSION}-noble" \
  npx playwright test "$@"
