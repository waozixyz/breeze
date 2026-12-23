#!/bin/sh
# Dedicated debuggable test app. Do not install it over any existing app.
set -eu
cd "$(dirname "$0")/.."
export ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_SIGNING=debug
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.backupcheck
export ZIRAN_ANDROID_APK=${ZIRAN_ANDROID_APK:-$PWD/build/backup-check.apk}
export ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_JOBS=1 ZIRAN_BUILD_JOBS=1 MAKEFLAGS=-j1
../../ziran/android/build.sh build ../waozi/breeze/tests/backup-shell.test.tsx
