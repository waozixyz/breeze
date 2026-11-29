#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bin=${1:-"$root/build/packages/ziran/build/bin"}
work=$root/build/sync-worker-host-test

mkdir -p "$work/generated"
"$bin/zi2zir" --check-only --define PLATFORM_DESKTOP --root "$root/src" \
    "$root/src/app/sync_worker_host.zi"
"$bin/zi2c" --define PLATFORM_DESKTOP \
    --entry sync_worker_host_link:main --root "$root/tests" \
    --module-path "$root/src" -o "$work/generated" \
    "$root/tests/sync_worker_host_link.zi"

"${CC:-cc}" -std=c11 -D_DEFAULT_SOURCE -O2 -pthread \
    -I"$root/build/packages/ziran/include" -iquote "$work/generated" \
    "$work/generated"/*.c -o "$work/test"
env -u DISPLAY -u WAYLAND_DISPLAY -u XAUTHORITY -u GDK_DISPLAY \
    "$work/test"

if [ "${ZIRAN_TEST_GO:-0}" = 1 ]; then
    "$bin/ziran" ir --target=go --root "$root/tests" \
        -o "$work/ir" "$root/tests/sync_worker_host_link.zi"
    for extension in zi zir; do
        source="$root/tests/sync_worker_host_link.zi"
        if [ "$extension" = zir ]; then source="$work/ir/sync_worker_host_link.zir"; fi
        output="$work/go-$extension"
        "$bin/ziran" build --target=go --exe --pkg main \
            --entry sync_worker_host_link:main --root "$root/tests" \
            -o "$output" "$source"
        CGO_ENABLED=0 GO111MODULE=off go -C "$output" run .
        CGO_ENABLED=1 GO111MODULE=off go -C "$output" run -race .
    done
fi

"$bin/zi2zir" --check-only --define PLATFORM_WEB --root "$root/src" \
    "$root/src/app/sync_worker_host.zi"
echo "Inbe Ziran sync worker host test passed"
