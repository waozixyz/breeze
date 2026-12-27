#!/bin/sh
# Build only. The runner takes the Moto lock after packaging finishes.
set -eu
cd "$(dirname "$0")/.."
export ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_SIGNING=debug
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.skintest
export ZIRAN_ANDROID_APK="$PWD/build/skins-check.apk" ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_JOBS=${ZIRAN_ANDROID_JOBS:-1}
export ZIRAN_BUILD_JOBS=$ZIRAN_ANDROID_JOBS MAKEFLAGS=-j$ZIRAN_ANDROID_JOBS
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-skins.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
sed -e 's|<application |<application android:debuggable="true" |' \
    -e '/<uses-sdk/i\    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />' \
    android/manifest.xml > "$work/manifest.xml"
../../ziran/ziran/ziran icons assets/icon.png -o "$work/res"
cp -R android/res/. "$work/res/"
sed -i "s/android:targetPackage=\"xyz.waozi.inbe\"/android:targetPackage=\"$ZIRAN_ANDROID_PACKAGE\"/g" "$work/res/xml/shortcuts.xml"
python3 ../practice/figure/pack-models.py assets/figure "$work/files/assets/figure"
export ZIRAN_ANDROID_ASSETS="$work/files"
export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml" ZIRAN_ANDROID_RES="$work/res"
../../ziran/ziran/android/build.sh build ../../waozi/breeze/tests/skins.test.tsx
