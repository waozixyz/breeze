#!/bin/bash
set -euo pipefail
app=../waozi/breeze
. "$app/android/version.properties"
export ZIRAN_ANDROID_SIGNING=unsigned ANDROID_NDK_HOME="$ANDROID_HOME/ndk/28.2.13676358"
output="$PWD/$app/build/inbe-$versionName"
case $1 in
    fdroid|gplay) export ZIRAN_ANDROID_ABIS='armeabi-v7a arm64-v8a' ;;
    x86|x86_64|armeabi-v7a|arm64-v8a) export ZIRAN_ANDROID_ABIS="$1" ;;
    *) exit 2 ;;
esac
./ziran check "$app/app.tsx"
# A TLS disconnect from the audio mirrors can interrupt an otherwise valid
# download. Scope retries to this job. The SDK verifies each archive's digest.
export CURL_HOME="$RUNNER_TEMP/breeze-curl"
mkdir -p "$CURL_HOME"
printf '%s\n' 'retry = 4' 'retry-all-errors' 'retry-max-time = 120' > "$CURL_HOME/.curlrc"
sh modules/audio/prepare-android.sh
# The SDK links Android OpenSSL from build/android-deps; this builds it there.
# Its script knows the arm ABIs only, so x86 comes from release/openssl-x86.sh.
case $1 in
    x86|x86_64) sh "$app/release/openssl-x86.sh" ;;
    *) sh modules/mldsa44/prepare-android.sh ;;
esac
case $1 in
    fdroid) export ZIRAN_ANDROID_EDITION=fdroid ;;
    gplay) export BREEZE_GRADLE=gradle BREEZE_BUNDLE="$output-gplay-unsigned.aab" \
        ZIRAN_ANDROID_GRADLE="$PWD/$app/android/gradle-release.sh" ZIRAN_ANDROID_EDITION=gplay ;;
esac
sh "$app/android/build.sh" build
mv "$app/build/breeze-unsigned.apk" "$output-$1-unsigned.apk"
if [ "$1" = fdroid ]; then
    ZIRAN_ANDROID_EDITION=standard sh "$app/android/build.sh" build
    mv "$app/build/breeze-unsigned.apk" "$output-unsigned.apk"
fi
