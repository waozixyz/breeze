#!/bin/sh
# Build the extension using the same generated ZX image loader as the website.
set -eu
cd "$(dirname "$0")/../../../ziran/ziran"
app=../../waozi/breeze
: "${1:?Pass the verified production Pages snapshot directory}"
cache=${XDG_CACHE_HOME:-$HOME/.cache}/ziran/waozi/breeze
mkdir -p "$cache"
work=$(mktemp -d "$cache/extension.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
sh "$app/android/current-tree.sh"
unset ZIRAN_WEB_ASSETS
export EMCC_CFLAGS="${EMCC_CFLAGS:-} -DWAOZI_PACKAGED_EXTENSION"
python3 ../../waozi/practice/figure/pack-models.py "$app/assets/figure" "$work/web/assets/figure"
./ziran build "$app/app.tsx" --target web -o "$work/web/index"
python3 "$app/site/prepare-web.py" "$1" "$work/web" "$work/pages"
python3 "$app/extensions/package.py" "$work/pages"
