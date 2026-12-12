#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../.."
app=apps/waozi/breeze
mode=${1:-build}
signing=${ZIRAN_ANDROID_SIGNING:-debug}
case "$signing:$mode" in
    debug:build|debug:install|debug:run)
        package=${ZIRAN_ANDROID_PACKAGE:-xyz.waozi.inbe.debug}
        case "$package" in
            xyz.waozi.inbe.debug|xyz.waozi.inbe.gplay.debug|xyz.waozi.inbe.verification) ;;
            *) echo 'Choose the Breeze debug or private verification package' >&2; exit 1 ;;
        esac
        export ZIRAN_ANDROID_VERSION_CODE=${ZIRAN_ANDROID_VERSION_CODE:-6}
        export ZIRAN_ANDROID_VERSION_NAME=${ZIRAN_ANDROID_VERSION_NAME:-0.1.5}
        apk=breeze.apk
        sh "$app/android/current-tree.sh"
        ;;
    unsigned:build)
        # Play shipped 199. The Inner Breeze version files already assign 200
        # and 201. Hand an unsigned candidate to the established edition signer.
        package=xyz.waozi.inbe
        : "${ZIRAN_ANDROID_VERSION_CODE:?Set the next available Inner Breeze version code}"
        : "${ZIRAN_ANDROID_VERSION_NAME:?Set the intended Inner Breeze version name}"
        case "$ZIRAN_ANDROID_VERSION_CODE" in
            ''|0*|*[!0-9]*) echo 'Expected a positive decimal version code' >&2; exit 1 ;;
        esac
        if [ "${#ZIRAN_ANDROID_VERSION_CODE}" -gt 10 ] ||
           ! [ "$ZIRAN_ANDROID_VERSION_CODE" -ge 202 ] ||
           ! [ "$ZIRAN_ANDROID_VERSION_CODE" -le 2100000000 ]; then
            echo 'Inner Breeze production candidates must use a code from 202 through 2100000000' >&2
            exit 1
        fi
        apk=breeze-unsigned.apk
        ;;
    *) echo 'Choose a debug build/install/run or an unsigned production build' >&2; exit 1 ;;
esac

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
export ZIRAN_ANDROID_PACKAGE="$package"
export ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_APK="$work/breeze.apk"
android/build.sh "$mode" "$app/app.tsx"

mv -f "$work/breeze.apk" "$app/build/$apk"
echo built "$app/build/$apk"
