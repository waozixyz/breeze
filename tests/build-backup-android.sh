#!/bin/sh
# Dedicated debuggable test app. Do not install it over any existing app.
set -eu
cd "$(dirname "$0")/.."
export ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_SIGNING=debug
case "${1:-backup}" in
    backup) entry=backup-shell; export ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.backupcheck ;;
    picture) entry=picture; export ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.picturetest ;;
    *) exit 2 ;;
esac
export ZIRAN_ANDROID_APK=${ZIRAN_ANDROID_APK:-$PWD/build/${1:-backup}-check.apk}
export ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_JOBS=1 ZIRAN_BUILD_JOBS=1 MAKEFLAGS=-j1
# This test can create a synthetic account. Keep it offline even on a connected phone.
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-test-manifest.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
# Use the release components, including both aliases, without letting any
# shortcut address a real installation.
sed -e 's|<application |<application android:debuggable="true" |' \
    -e '/<uses-sdk/i\    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />' \
    android/manifest.xml > "$work/manifest.xml"
../../ziran/ziran/ziran icons assets/icon.png -o "$work/res"
cp -R android/res/. "$work/res/"
sed -i "s/android:targetPackage=\"xyz.waozi.inbe\"/android:targetPackage=\"$ZIRAN_ANDROID_PACKAGE\"/g" "$work/res/xml/shortcuts.xml"
python3 ../practice/figure/pack-models.py assets/figure "$work/files/assets/figure"
export ZIRAN_ANDROID_ASSETS="$work/files"
export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml" ZIRAN_ANDROID_RES="$work/res"
../../ziran/ziran/android/build.sh build "../../waozi/breeze/tests/$entry.test.tsx"
permissions=$(aapt dump permissions "$ZIRAN_ANDROID_APK")
if printf '%s\n' "$permissions" | grep -q android.permission.INTERNET; then
    echo 'The disposable test app must be offline.' >&2
    exit 1
fi
