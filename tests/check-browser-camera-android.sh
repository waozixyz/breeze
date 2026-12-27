#!/bin/sh
# Run with Chrome open on the USB Moto. The default stops at the camera chooser.
# For a real capture and reload, point the rear camera at a test subject and run
# nice -n 15 sh tests/check-browser-camera-android.sh --capture
set -eu
cd "$(dirname "$0")/.."
case ${1:---chooser} in
  --chooser|--capture) mode=${1:---chooser} ;;
  *) echo "Usage: $0 [--chooser|--capture]" >&2; exit 2 ;;
esac
prefix="diary-camera-$(node -p 'crypto.randomUUID()')"
trap 'rm -f "build/$prefix.html" "build/$prefix.js" "build/$prefix.wasm" "build/$prefix-web.zx" "build/$prefix-native-module.mjs" "build/$prefix-native-derive-worker.js"' EXIT
export EMCC_CORES=2 MAKEFLAGS=-j2 ZIRAN_BUILD_JOBS=2
../../ziran/ziran/ziran build app.tsx --target web -o "build/$prefix"
flock -w 600 "$HOME/.cache/harmony/moto.lock" node tests/check-browser-camera-android.mjs "$prefix" "$mode"
