#!/bin/sh
# Dedicated debuggable test app. Do not install it over any existing app.
set -eu
cd "$(dirname "$0")/.."
export ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_SIGNING=debug
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.backupcheck
export ZIRAN_ANDROID_APK=${ZIRAN_ANDROID_APK:-$PWD/build/backup-check.apk}
export ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_JOBS=1 ZIRAN_BUILD_JOBS=1 MAKEFLAGS=-j1
# This test can create a synthetic account. Keep it offline even on a connected phone.
manifest=$(mktemp "${TMPDIR:-/tmp}/breeze-test-manifest.XXXXXXXX")
trap 'rm -f -- "$manifest"' EXIT
sed -e 's|<manifest |<manifest xmlns:tools="http://schemas.android.com/tools" |' \
    -e '/<uses-sdk/i\    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />' \
    ../../ziran/android/ZxManifest.xml > "$manifest"
export ZIRAN_ANDROID_MANIFEST="$manifest"
../../ziran/android/build.sh build ../waozi/breeze/tests/backup-shell.test.tsx
permissions=$(aapt dump permissions "$ZIRAN_ANDROID_APK")
if printf '%s\n' "$permissions" | grep -q android.permission.INTERNET; then
    echo 'The disposable test app must be offline.' >&2
    exit 1
fi
