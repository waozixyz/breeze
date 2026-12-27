#!/bin/sh
# Sample the real window without adding a test frame callback to the application.
set -eu
cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
../../ziran/ziran/ziran build app.tsx --target native -o "$work/breeze"
sha256sum "$work/breeze"
mkdir -p "$work/ziran/breeze"
printf '%s' '{"version":1,"step":3,"done":true}' > "$work/ziran/breeze/guide"
export HOME="$work" XDG_DATA_HOME="$work" XDG_CONFIG_HOME="$work" XDG_CACHE_HOME="$work"
export XDG_RUNTIME_DIR="$work" XDG_SESSION_TYPE=x11
xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' unshare -Urn python3 - <<'PY'
import hashlib
import os
from pathlib import Path
import subprocess
import time

app = subprocess.Popen([Path.home()/'breeze'])
try:
    window = subprocess.check_output(['xdotool', 'search', '--sync', '--onlyvisible', '--pid', str(app.pid)], timeout=25).splitlines()[0]
    def sample():
        image = subprocess.check_output(['import', '-window', window, '-crop', '320x180+20+100', 'rgb:-'])
        fields = Path(f'/proc/{app.pid}/stat').read_text().rsplit(')', 1)[1].split()
        return time.monotonic(), (int(fields[11])+int(fields[12]))/os.sysconf('SC_CLK_TCK'), hashlib.sha256(image).hexdigest()

    def interval(name, seconds):
        a, cpu, before = sample()
        time.sleep(seconds)
        b, end, after = sample()
        print(name, 'seconds', round(b-a, 3), 'cpu_seconds', round(end-cpu, 3), 'percent_one_core', round(100*(end-cpu)/(b-a), 2), 'changed', before != after, flush=True)
        return before != after

    time.sleep(5)
    active = interval('active', 4)
    time.sleep(25)
    idle = interval('idle', 8)
    settled = interval('settled', 10)
    subprocess.run(['xdotool', 'mousemove', '--window', window, '130', '145'], check=True)
    time.sleep(.5)
    awake = interval('resumed', 3)
    assert active and not idle and not settled and awake
finally:
    app.terminate()
    try:
        app.wait(timeout=8)
    except subprocess.TimeoutExpired:
        app.kill()
        app.wait()
PY
