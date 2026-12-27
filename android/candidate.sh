#!/bin/sh
# Build one complete, versioned Android candidate from the current Ziran tree.
set -eu
cd "$(dirname "$0")/../../../ziran/ziran"
app=../../waozi/breeze
"$app/release/update-version.sh"
. "$app/android/version.properties"
sh "$app/android/current-tree.sh"
export ZIRAN_ANDROID_SIGNING=unsigned
unset ZIRAN_ANDROID_PACKAGE ZIRAN_ANDROID_VERSION_CODE ZIRAN_ANDROID_VERSION_NAME ZIRAN_ANDROID_BUNDLE
export ZIRAN_ANDROID_ABIS='armeabi-v7a arm64-v8a'
output="$PWD/$app/build/inbe-$versionName"
for edition in gplay fdroid; do
    base="$output-$edition"
    export ZIRAN_ANDROID_SYMBOLS="$base.symbols.zip"
    if [ "$edition" = gplay ]; then
        BREEZE_GRADLE=${ZIRAN_ANDROID_GRADLE:-gradle} BREEZE_BUNDLE="$base-unsigned.aab" \
            ZIRAN_ANDROID_GRADLE="$PWD/$app/android/gradle-release.sh" \
            ZIRAN_ANDROID_EDITION=gplay sh "$app/android/build.sh" build
    else
        ZIRAN_ANDROID_EDITION=fdroid sh "$app/android/build.sh" build
    fi
    mv "$app/build/breeze-unsigned.apk" "$base-unsigned.apk"
done
ZIRAN_ANDROID_SYMBOLS="$output.symbols.zip" ZIRAN_ANDROID_EDITION=standard \
    sh "$app/android/build.sh" build
mv "$app/build/breeze-unsigned.apk" "$output-unsigned.apk"
