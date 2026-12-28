#!/bin/sh
set -eu
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
../../ziran/ziran/ziran build tests/report-layout.test.tsx --target native -o "$work/check"
export HOME="$work" XDG_DATA_HOME="$work" XDG_CONFIG_HOME="$work" XDG_CACHE_HOME="$work"
xvfb-run -a -s '-screen 0 900x800x24 -nolisten tcp' unshare -Urn sh -eu -c '
  stdbuf -oL "$HOME/check" >"$HOME/layout" & pid=$!
  trap '\''kill "$pid" 2>/dev/null || true; wait "$pid" || true; cat "$HOME/layout"'\'' EXIT
  id=$(timeout 15 xdotool search --sync --onlyvisible --name "Breeze isolated report" |head -1)
  for w in 320 360 480; do
    xdotool windowsize "$id" "$w" 640
    timeout 10 sh -c "until grep -Fq \"Report [${w},\" \"$HOME/layout\"; do sleep 0.1; done"
  done
  set -- $(grep "^Targets " "$HOME/layout" | tail -1)
  xdotool windowfocus "$id" mousemove --window "$id" "$2" "$3" click 1
  xdotool type --delay 30 "Practice stopped after PiP"
  xdotool mousemove --window "$id" "$4" "$5" click 1
  timeout 8 sh -c "until grep -Fq \"PASS Send\" \"$HOME/layout\"; do sleep 0.1; done"
'
