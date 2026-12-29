#!/bin/sh
# Clearing the data of this device, in a folder of its own under /tmp.
set -eu
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-clear.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
export PKG_CONFIG_PATH="${PKG_CONFIG_PATH:-$HOME/.local/lib/pkgconfig}"
flags=$(pkg-config --cflags --libs sqlite3)
# shellcheck disable=SC2086
cc -std=gnu11 -Wall -Wextra -Werror -g -fsanitize=address,undefined -Isrc/device \
    tests/clear-data.c src/device/erase.c src/device/old_keys.c $flags \
    -o "$work/clear-data-test"
LD_LIBRARY_PATH="${LD_LIBRARY_PATH:-$HOME/.local/lib}" "$work/clear-data-test" "$work/data"
cc -std=gnu11 -Wall -Wextra -Werror -g -fsanitize=address,undefined -Isrc/device \
    tests/restart.c src/device/restart.c -o "$work/restart-test"
"$work/restart-test"
