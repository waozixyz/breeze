#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-space.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
cc -std=gnu11 -O1 -ffunction-sections -fdata-sections -I../../ziran/ziran/src \
   -I../../ziran/ziran/modules/host $(pkg-config --cflags sqlite3) tests/legacy-audio-space.c \
   -Wl,--gc-sections -Wl,--wrap=write -o "$work/check"
"$work/check" "$work"
