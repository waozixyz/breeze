#!/bin/sh
set -eu

# Account import/export/migration and storage behavior, run against a real
# SQLite database in a temporary directory.
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ziran=${1:-"$root/build/packages/ziran/build/bin/ziran"}
liboqs=${2:-"$root/vendor-builds/linux/x86_64/inbe-liboqs/lib/liboqs.a"}
compile_only=${3:-}
if [ -n "$compile_only" ] && [ "$compile_only" != "--compile-only" ]; then
    echo "usage: $0 [ziran] [liboqs] [--compile-only]" >&2
    exit 2
fi
work=$root/build/sync-account-zi-test
include=$root/build/packages/ziran/include

# Refuse unsafe fixture storage before compiling or creating any account data.
cd "$root"
if ! git check-ignore -q work/sync-account-zi-test/data; then
    echo "sync-account-zi-test: fixture data must be ignored by Git: work/sync-account-zi-test/data" >&2
    exit 1
fi

rm -rf "$work"
mkdir -p "$work/generated"
python3 scripts/stage-practice-figure.py
# shellcheck disable=SC2086
sh scripts/run-ziran.sh "$ziran" build --project --offline ${PACKAGE_FLAGS:-} --target=c \
    --module-path "$root/build/practice-figure" \
    --define ANDROID_BUILD --root "$root/tests" \
    --entry sync_account_behavior:Check \
    -o "$work/generated" "$root/tests/sync_account_behavior.zi" \
    "$root/tests/sync_test_host.zi"
cat > "$work/generated/main.c" <<'C'
#include "sync_account_behavior.h"
#include <stdio.h>
#include <stdlib.h>

/* Account warnings use Android's log sink in the real cancellation path. */
int32_t __android_log_write(int32_t priority, uint8_t *tag, uint8_t *text)
{
    (void)priority;
    (void)tag;
    (void)text;
    return 0;
}

int main(void)
{
    int result = Check();
    if (result != 0) fprintf(stderr, "check failed with code %d\n", result);
    return result == 0 ? 0 : 1;
}
C
# Exercise Android's real push effect boundary with the fixture's host callback.
# The desktop implementation is empty and can be removed before C generation.
"${CC:-cc}" -std=c11 -O0 -ffunction-sections -fdata-sections \
    -I"$include" -I"$work/generated" -I"$root/vendor-builds/sqlite" \
    -I"$root/vendor-builds/linux/x86_64/inbe-liboqs/include" \
    "$work/generated"/*.c "$root/vendor-builds/sqlite/sqlite3.c" \
    "$root/build/packages/monocypher/src/monocypher.c" "$liboqs" \
    "$root/vendor-builds/linux/x86_64/audio-codecs/libziran_mp3.a" \
    "$root/vendor-builds/linux/x86_64/audio-codecs/libvorbisfile.a" \
    "$root/vendor-builds/linux/x86_64/audio-codecs/libvorbis.a" \
    "$root/vendor-builds/linux/x86_64/audio-codecs/libogg.a" \
    "$root/vendor-builds/linux/x86_64/audio-codecs/libopus/libopus.a" \
    -Wl,--gc-sections -ldl -lpthread -lm -o "$work/test"
if [ "$compile_only" = "--compile-only" ]; then
    exit 0
fi
# Storage must never open the real data directory.
APP_DATA_ROOT=work/sync-account-zi-test/data
export APP_DATA_ROOT
mkdir -p "$APP_DATA_ROOT"
env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u GDK_DISPLAY "$work/test"
rm -rf "$root/work/sync-account-zi-test"
