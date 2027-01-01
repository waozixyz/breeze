#!/bin/sh
# A newer build takes over the window of a running one in the middle of each practice.
set -eu
cd "$(dirname "$0")/.."
sdk=$(cd ../../ziran/ziran && pwd -P)
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0 ZIRAN_ROOT="$sdk"
ulimit -c 0
scratch=$(mktemp -d "${TMPDIR:-/tmp}/breeze-handover.XXXXXX")
ln -s ../assets tests/assets
trap 'rm -f tests/assets tests/handover-2.test.tsx build/handover-1.zx build/handover-2.zx; rm -rf "$scratch"' EXIT
sed 's/^const build: number = 1;/const build: number = 2;/' tests/handover.test.tsx >tests/handover-2.test.tsx
export PKG_CONFIG_PATH="$(sh "$sdk/tools/native-env" --print-pkg-config-path)"
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}"
export SQLITE_HOME="${SQLITE_HOME:-$HOME/.local/sqlite3}"
export LIBGL_ALWAYS_SOFTWARE=1
# An image inside the project belongs to its app, as the ones that Studio builds.
"$sdk/build/ziran-compile" build tests/handover.test.tsx -o build/handover-1.zx
"$sdk/build/ziran-compile" build tests/handover-2.test.tsx -o build/handover-2.zx
"$sdk/tools/private-display" unshare -Urn python3 tests/check-handover.py "$scratch" "$@"
