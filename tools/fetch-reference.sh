#!/usr/bin/env bash
# Одноразовое скачивание ассетов референса https://leonida-gilt.vercel.app
set -euo pipefail
BASE=https://leonida-gilt.vercel.app
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
dl() { mkdir -p "$(dirname "$2")"; curl -fsS -m 60 -o "$2" "$BASE/$1"; echo "ok $1"; }
dl assets/atlas.png       "$ROOT/assets/atlas.png"
dl vendor/leaflet.js      "$ROOT/vendor/leaflet.js"
dl vendor/leaflet.css     "$ROOT/vendor/leaflet.css"
dl icons/icon.svg         "$ROOT/icons/icon.svg"
dl icons/icon-192.png     "$ROOT/icons/icon-192.png"
dl icons/icon-512.png     "$ROOT/icons/icon-512.png"
dl data/map-data.json     "$ROOT/tools/source/ref-map-data.json"
dl data/category-hints.js "$ROOT/tools/source/ref-category-hints.js"
echo "Готово. Теперь: node tools/build-data.mjs"
