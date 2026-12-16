#!/bin/bash
set -euo pipefail
app=../waozi/breeze
export ZIRAN_DISTRIBUTION=direct
export ZIRAN_WALT_PAY=${ZIRAN_WALT_PAY:-0}
. "$app/android/version.properties"
out="$PWD/dist"
mkdir -p "$out"
npm ci --ignore-scripts
# The compiler also emits TypeScript declarations beside the image.
./ziran build "$app/app.tsx" --target zx04 -o "$RUNNER_TEMP/inbe.zx"
python3 -c 'import sys; assert open(sys.argv[1], "rb").read(8) == b"ZX04\x04\x00\x00\x00", "Expected ZX04 (revision 4, flags 0)"' "$RUNNER_TEMP/inbe.zx"
cp "$RUNNER_TEMP/inbe.zx" "$out/inbe.zx"
targets=(web extension)
if [ "${1:-}" = web ]; then targets=(web); fi
for target in "${targets[@]}"; do
    if [ "$target" = extension ]; then export EMCC_CFLAGS=-DWAOZI_PACKAGED_EXTENSION; fi
    dir="$RUNNER_TEMP/$target"
    python3 "$app/../practice/figure/pack-models.py" "$app/assets/figure" "$dir/compiled/assets/figure"
    ./ziran build "$app/app.tsx" --target web -o "$dir/compiled/index"
    python3 "$app/site/prepare-web.py" "$dir/compiled" "$dir/pages"
done
(cd "$RUNNER_TEMP/web/pages" && zip -qr "$out/inbe-web.zip" build/web site-icons)
if [ "${1:-}" = web ]; then exit 0; fi
python3 "$app/extensions/package.py" "$RUNNER_TEMP/extension/pages"
cp "$app/build/inbe-$versionName-chrome.zip" "$out/inbe-chrome-web-store.zip"
cp "$app/build/inbe-$versionName-firefox.zip" "$out/inbe-firefox-addons.zip"
