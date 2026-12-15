#!/bin/bash
set -euo pipefail
app=apps/waozi/breeze
. "$app/android/version.properties"
out="$PWD/dist"
mkdir -p "$out"
npm ci --ignore-scripts
./ziran build "$app/app.tsx" --target zx03 -o "$out/inbe.zx"
test "$(head -c4 "$out/inbe.zx")" = ZX03
for target in web extension; do
    if [ "$target" = extension ]; then export EMCC_CFLAGS=-DWAOZI_PACKAGED_EXTENSION; fi
    dir="$RUNNER_TEMP/$target"
    export XDG_CACHE_HOME="$dir/cache"
    python3 "$app/../practice/figure/pack-models.py" "$app/assets/figure" "$dir/compiled/assets/figure"
    ./ziran build "$app/app.tsx" --target web -o "$dir/compiled/index"
    python3 "$app/site/prepare-web.py" "$dir/compiled" "$dir/pages"
done
(cd "$RUNNER_TEMP/web/pages" && zip -qr "$out/inbe-web.zip" build/web site-icons)
python3 "$app/chrome/package.py" "$RUNNER_TEMP/extension/pages"
cp "$app/build/inbe-$versionName-chrome.zip" "$out/inbe-chrome-web-store.zip"
cp "$app/build/inbe-$versionName-firefox.zip" "$out/inbe-firefox-addons.zip"
