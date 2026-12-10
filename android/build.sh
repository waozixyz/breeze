#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../.."
app=apps/waozi/breeze
cache=${XDG_CACHE_HOME:-$HOME/.cache}/ziran/waozi/breeze
mkdir -p "$cache" "$app/build"
cache=$(cd "$cache" && pwd -P)
case "$cache" in
    "$(pwd -P)"|"$(pwd -P)"/*)
        echo 'Breeze needs an Android build cache outside the source checkout' >&2
        exit 1 ;;
esac
work=$(mktemp -d "$cache/android.XXXXXXXX")
trap 'rm -rf "$work"' EXIT

export ZIRAN_ANDROID_BUILD="$work"
export ZIRAN_ANDROID_MANIFEST="$app/android/manifest.xml"
export ZIRAN_ANDROID_PACKAGE=xyz.waozi.breeze
export ZIRAN_ANDROID_APK="$work/breeze.apk"
android/build.sh "${1:-build}" "$app/app.tsx"

mv -f "$work/breeze.apk" "$app/build/breeze.apk"
echo built "$app/build/breeze.apk"
