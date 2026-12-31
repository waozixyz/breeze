#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-space.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
export PKG_CONFIG_PATH="${PKG_CONFIG_PATH:-$HOME/.local/lib/pkgconfig}"
cc -std=gnu11 -O1 -ffunction-sections -fdata-sections -I../../ziran/ziran/src \
   -I../../ziran/ziran/modules/host $(pkg-config --cflags sqlite3) tests/legacy-audio-space.c \
   -Wl,--gc-sections -Wl,--wrap=write -o "$work/check"
"$work/check" "$work"
