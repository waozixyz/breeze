#!/bin/sh
# Run under the Moto lock. The only files on-device are in our fresh directory.
set -eu
cd "$(dirname "$0")/.."
serial=ZE2223BQZT
phone() { adb -s "$serial" "$@"; }
test "$(phone get-serialno)" = "$serial"
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}
ndk=${ANDROID_NDK_HOME:-$(ls -d "$sdk"/ndk/* | sort -V | tail -1)}
compiler=$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/armv7a-linux-androideabi24-clang
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-audio.XXXXXXXX")
remote=
cleanup() {
    rm -rf -- "$work"
    if [ -n "$remote" ]; then phone shell rm -rf "$remote"; fi
}
trap cleanup EXIT
"$compiler" -std=gnu11 -O1 -ffunction-sections -fdata-sections -I../../ziran/ziran/src \
   -I../../ziran/ziran/modules/host $(pkg-config --cflags sqlite3) tests/legacy-audio-space.c \
   -Wl,--gc-sections -Wl,--wrap=write -o "$work/check"
path=$(phone shell mktemp -d /data/local/tmp/breeze-audio.XXXXXXXX | tr -d '\r')
printf '%s\n' "$path" | grep -Exq '/data/local/tmp/breeze-audio\.[a-zA-Z0-9]{8}'
remote=$path
phone push "$work/check" "$remote/check"
phone shell "$remote/check" "$remote"
