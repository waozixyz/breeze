#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sdk=$(cd ../../ziran/ziran && pwd -P)
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
ulimit -c 0
scratch=$(mktemp -d "${TMPDIR:-/tmp}/breeze-close.XXXXXX")
# Assets resolve beside the entry, and Practice's banners show the guides.
ln -s ../assets tests/assets
trap 'rm -f tests/assets; rm -rf "$scratch"' EXIT
export ZIRAN_ROOT="$sdk" BUILD_DIR="$scratch"
export PKG_CONFIG_PATH="$(sh "$sdk/tools/native-env" --print-pkg-config-path)"
make -s -j1 -C "$sdk" -f Makefile -f - "$BUILD_DIR/ziran-ui" <<MAKE
ZX_VIEW_FLAGS += -O0 -Wl,--wrap=zx_ui_run $PWD/tests/practice-close.c
MAKE
export SQLITE_HOME="${SQLITE_HOME:-$HOME/.local/sqlite3}"
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}"
export HOME="$scratch" ZX_NAMESPACE_ROOT="$scratch" XDG_CONFIG_HOME="$scratch/config"
export XDG_DATA_HOME="$scratch/data" LIBGL_ALWAYS_SOFTWARE=1
mkdir -p "$XDG_DATA_HOME/ziran/breeze"
printf 1 > "$XDG_DATA_HOME/ziran/breeze/isolated-close"
"$sdk/tools/refuse-user-data" xvfb-run -a -s '-screen 0 1024x900x24 -nolisten tcp' \
  unshare -Urn timeout 120 "$sdk/build/ziran-compile" run tests/practice-close.test.tsx
