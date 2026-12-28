#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [[ ${1:-check.cjs} == check.cjs ]]; then bash build.sh; fi
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
exec 9<"$TMPDIR"
export TMPDIR=/proc/$$/fd/9
xvfb-run -a -s '-screen 0 1600x1000x24' node "${1:-check.cjs}"
