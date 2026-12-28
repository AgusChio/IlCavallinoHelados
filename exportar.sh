#!/usr/bin/env bash
# Regenera todos los PNG (1920x1080) a partir de carteleria.html
set -e
cd "$(dirname "$0")"
DIR="$(pwd -W)"
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
mkdir -p grupos 4-pantallas

foto() {
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(cygpath -w "${TMP:-/tmp}")\\helados-chrome" \
    --window-size=1920,1080 --virtual-time-budget=4000 \
    --screenshot="$DIR/$2" "file:///$DIR/carteleria.html?$1" 2>/dev/null
  echo "$2"
}

i=1
for n in frutales cremas-frutales cremas-clasicas chocolates dulces-de-leche frutos-secos-y-regionales especialidades-y-postres; do
  foto "g=$i" "grupos/$i-$n.png"
  i=$((i + 1))
done
for t in 1 2 3 4; do foto "tv=$t" "4-pantallas/pantalla-$t.png"; done
