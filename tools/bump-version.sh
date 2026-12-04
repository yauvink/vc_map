#!/usr/bin/env bash
# Поднять версию приложения: ./tools/bump-version.sh 1.2.0
set -euo pipefail
V="${1:?Укажите версию, например 1.2.0}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
sed -i.bak -E "s/APP_VERSION = '[^']+'/APP_VERSION = '$V'/" "$ROOT/js/version.js"
sed -i.bak -E "s/^const VERSION = '[^']+'/const VERSION = '$V'/" "$ROOT/sw.js"
rm -f "$ROOT/js/version.js.bak" "$ROOT/sw.js.bak"
grep -h "VERSION" "$ROOT/js/version.js" "$ROOT/sw.js" | grep -v '^//'
