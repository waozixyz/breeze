#!/bin/sh
set -eu

report_failure() {
    status=$?
    if [ "$status" -ne 0 ]; then
        printf 'SDK %s failed with status %s\n' "$phase" "$status" >&2
        df -h . >&2 || :
        for counter in memory.max memory.peak memory.events; do
            path=/sys/fs/cgroup/$counter
            if [ -r "$path" ]; then
                printf '%s\n' "$counter" >&2
                cat "$path" >&2 || :
            fi
        done
    fi
    exit "$status"
}

phase='locked package setup'
trap report_failure EXIT
source_cache=/run/inbe-source-cache
if [ "${INBE_REQUIRE_SOURCE_CACHE:-}" = 1 ] || [ -d "$source_cache" ]; then
    export XDG_CACHE_HOME="$PWD/.cache"
    python3 packaging/linux/prepare-sdk-packages.py "$source_cache"
fi

# Native Make reads package manifests while parsing, before it can remake
# build/packages.mk. Link the locked sources before that first read.
phase='locked package links'
sh scripts/packages.sh --locked
phase='locked module paths'
sh scripts/package-paths.sh >/dev/null

phase='native dependencies'
make PACKAGE_FLAGS=--locked vendor-prebuilds-native
phase='native application build'
make PACKAGE_FLAGS=--locked native
