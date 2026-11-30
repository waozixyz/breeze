#!/usr/bin/env bash
set -euo pipefail

embuilder=${1:-embuilder}
# The zlib port writes sysroot/lib/pkgconfig/zlib.pc without creating the
# directory, so a cold or cleared cache crashes until the sysroot (which
# ships that directory) is installed. Installing it is a no-op when current.
"$embuilder" build sysroot
for attempt in 1 2 3; do
    if "$embuilder" build zlib; then
        exit 0
    fi
    if [ "$attempt" -eq 3 ]; then
        echo "Emscripten zlib port could not be fetched after 3 attempts" >&2
        exit 1
    fi
    sleep $((attempt * 10))
done
