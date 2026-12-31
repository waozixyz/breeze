#!/bin/sh
# Exercise Android scene coordinates and the embedded editor in a real ZX image.
set -eu
cd "$(dirname "$0")/.."
sdk=$(cd ../../ziran/ziran && pwd -P)
# Diary owns the journal scenario; ziran.toml links it from ../diary.
diary=$(cd ../diary && pwd -P)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
ulimit -c 0

if [ "${1:-}" != --offline ]; then
    javac -d "$scratch" "$sdk/android/java/com/ziran/app/SceneViewport.java" \
        "$sdk/tests/android/SceneViewportTest.java"
    java -cp "$scratch" com.ziran.app.SceneViewportTest
fi

# Only the scratch UI runner gets a different event loop. Reuse the checkout's
# compiler and native providers, leaving the shared build directory alone.
export ZIRAN_ROOT="$sdk" BUILD_DIR="$scratch"
export PKG_CONFIG_PATH="$(sh "$sdk/tools/native-env" --print-pkg-config-path)"
make -s -C "$sdk" -f Makefile -f - "$scratch/ziran-ui" <<MAKE
ZX_RUN_FLAGS += -O0
ZX_VIEW_FLAGS += -I$diary/tools -Wl,--wrap=zx_ui_run $PWD/tests/diary-ime.c
MAKE
export SQLITE_HOME="${SQLITE_HOME:-$HOME/.local/sqlite3}"
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}"
export HOME="$scratch" ZX_NAMESPACE_ROOT="$scratch" XDG_CONFIG_HOME="$scratch/config"
export XDG_DATA_HOME="$scratch/data" LIBGL_ALWAYS_SOFTWARE=1
if [ "${1:-}" = --offline ]; then
    export DIARY_RETURNS_OUT="$scratch/out"
    mkdir -p "$DIARY_RETURNS_OUT"
    PYTHONPATH="$diary/tools" xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' \
        python3 -B tests/diary-offline.py "$sdk/tools/refuse-user-data" \
        "$scratch/ziran-compile" run app.tsx
    exit
fi
"$sdk/tools/refuse-user-data" xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' \
    timeout 120 "$sdk/build/ziran-compile" run app.tsx >"$scratch/result"
cat "$scratch/result"
grep -qx 'Embedded Diary navigation passed' "$scratch/result"

# Diary's insert-then-Backspace scenario: fresh paragraph breaks in the middle
# and at the end of a long pasted entry, by desktop keys and input method,
# checked in a fresh profile against the journal queued for sync.
profile="$scratch/returns"
mkdir -p "$profile/out"
HOME="$profile" ZX_NAMESPACE_ROOT="$profile" XDG_CONFIG_HOME="$profile/config" \
XDG_DATA_HOME="$profile/data" DIARY_RETURNS_OUT="$profile/out" \
    "$sdk/tools/refuse-user-data" xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' \
    timeout 600 python3 "$diary/tools/journal_outbox.py" run "$profile" "$profile/out" \
    "$sdk/build/ziran-compile" run app.tsx
