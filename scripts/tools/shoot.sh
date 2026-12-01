#!/usr/bin/env bash
# Screenshots every slide of the presentation in its final state, with headless Chrome.
# The dev server (npm run dev) or the preview server (npm run preview) must be running.
# Usage, from the repo root: bash scripts/tools/shoot.sh [base-url] [out-dir] [width] [height] [extra-query]
BASE="${1:-http://localhost:5173/}"
OUT="${2:-docs/presentation-preview}"
W="${3:-1600}"
H="${4:-946}"
EXTRA="${5:-}"   # extra query, e.g. "&clean=1" for slides without the control bar
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
PROFILE="$(cygpath -w "${TEMP:-/tmp}/chrome-shoot")"
read -r -a STEPS <<< "$(node -e "console.log(require('./dashboard/src/present/notes.json').slides.map(s=>s.steps).join(' '))")"
mkdir -p "$OUT"
for i in "${!STEPS[@]}"; do
  n=$((i + 1))
  f="$(printf '%s/slide-%02d.png' "$OUT" "$n")"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$PROFILE" \
    --force-device-scale-factor=1 --window-size="$W,$H" --virtual-time-budget=6000 \
    --screenshot="$(cygpath -w "$PWD/$f")" "${BASE}#/present?n=${n}&s=${STEPS[$i]}${EXTRA}" >/dev/null 2>&1
  echo "$f"
done
