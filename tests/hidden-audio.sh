#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS PIPEWIRE_REMOTE PULSE_SINK PULSE_SOURCE
export HARMONY_DESKTOP_RECOVERY=0 XDG_SESSION_TYPE=x11
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export HOME="$work" XDG_CONFIG_HOME="$work" XDG_DATA_HOME="$work" XDG_CACHE_HOME="$work"
export XDG_STATE_HOME="$work" ZX_NAMESPACE_ROOT="$work" XDG_RUNTIME_DIR="$work"
export PIPEWIRE_RUNTIME_DIR="$work" PULSE_SERVER="unix:$work/pulse/native"
touch "$work/audio-fixture"
export GIO_USE_VFS=local NO_AT_BRIDGE=1
xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' unshare -Urn dbus-run-session -- \
    python3 tests/hidden-audio.py "$1"
