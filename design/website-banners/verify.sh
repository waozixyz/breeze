#!/bin/bash
set -eu
cd "$(dirname "$0")"
bash build.sh
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
exec 9<"$TMPDIR"
export TMPDIR=/proc/$$/fd/9
xvfb-run -a -s '-screen 0 1600x1000x24' node check.cjs
