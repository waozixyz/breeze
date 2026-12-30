#!/bin/sh
set -eu
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
../../ziran/ziran/ziran build tests/lumi-agreement.test.tsx --target native -o "$work/check"
export HOME="$work" XDG_DATA_HOME="$work" XDG_CONFIG_HOME="$work" XDG_CACHE_HOME="$work"
xvfb-run -a -s '-screen 0 900x800x24 -nolisten tcp' unshare -Urn sh -eu -c '
  stdbuf -oL "$HOME/check" >"$HOME/layout" & pid=$!
  trap '\''kill "$pid"; wait "$pid" || true'\'' EXIT
  id=$(timeout 15 xdotool search --sync --onlyvisible --name "Breeze isolated agreement" |head -1)
  for w in 320 360 480 840; do
    xdotool windowsize "$id" "$w" 640
    timeout 10 sh -c "until grep -Fq \"Agreement [${w},\" \"$HOME/layout\"; do sleep 0.1; done"
    # Layout can precede the first GPU presentation on a cold start.
    for attempt in $(seq 1 50); do
      sleep 0.1
      import -window "$id" "$HOME/$w.png"
      [ "$(identify -format %k "$HOME/$w.png")" -gt 16 ] && break
    done
  done
'
python3 - "$work" <<'PY'
import json, sys
from pathlib import Path
from PIL import Image

root = Path(sys.argv[1])
for line in (root / 'layout').read_text().splitlines():
    if not line.startswith('Agreement '):
        continue
    width, agree, later = json.loads(line.split(' ', 1)[1])
    if width not in (320, 360, 480, 840):
        continue
    image = Image.open(root / f'{width}.png').convert('RGB')
    x, y, w, h = (agree[key] for key in ('x', 'y', 'width', 'height'))
    # Count rows of white lettering inside the filled button, excluding corners.
    ink = [any(min(image.getpixel((i, j))) > 210 for i in range(x+20, x+w-20))
           for j in range(y+1, y+h-1)]
    lines = sum(on and not prev for prev, on in zip([False]+ink, ink))
    assert lines == 1 and not any(ink[:4]+ink[-4:]), (width, lines, ink)
    print('PASS agreement fits on one line at', width)
PY
