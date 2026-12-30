"""Linux process counters and banner samples on the benchmark's private X server."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import time


def sample(visible):
    pixels = None
    if visible:
        image = subprocess.check_output(['import', '-window', window, '-crop',
                                         '320x180+20+100', 'rgb:-'], timeout=5)
        pixels = hashlib.sha256(image).digest()
    fields = (proc / 'stat').read_text().rsplit(')', 1)[1].split()
    cpu = (int(fields[11]) + int(fields[12])) / os.sysconf('SC_CLK_TCK')
    status = dict(line.split(':', 1) for line in (proc / 'status').read_text().splitlines())
    return time.monotonic(), cpu, int(status['voluntary_ctxt_switches']), pixels


def interval(name, seconds, visible=True):
    start, cpu, switches, first = sample(visible)
    changes = 0
    for _ in range(seconds):
        time.sleep(1)
        end, used, count, pixels = sample(visible)
        changes += pixels != first
        first = pixels
    elapsed = end - start
    percent = 100 * (used - cpu) / elapsed
    print(profile, name, 'seconds', round(elapsed, 2), 'percent_one_core', round(percent, 2),
          'main_voluntary_switches', count - switches,
          'changed_samples', changes if visible else '-', flush=True)
    return changes, percent, (count - switches) / elapsed


_, binary, profile = sys.argv
app = subprocess.Popen([binary])
proc = Path(f'/proc/{app.pid}')
try:
    window = subprocess.check_output(['xdotool', 'search', '--sync', '--onlyvisible',
                                      '--pid', str(app.pid)], timeout=25).splitlines()[0]
    time.sleep(5)
    active = interval('visible', 5)
    if profile == 'normal':
        time.sleep(24)
    late = interval('late', 8)
    subprocess.run(['xdotool', 'windowunmap', '--sync', window], check=True, timeout=5)
    interval('hiding', 2, False)
    hidden = interval('hidden', 8, False)
    settled = interval('settled', 8, False)
    subprocess.run(['xdotool', 'windowmap', '--sync', window], check=True, timeout=5)
    if profile == 'normal':
        # A single change can be the expose repaint. Require motion after that.
        start = time.monotonic()
        previous = sample(True)[3]
        changed = 0
        while changed < 2:
            time.sleep(.02)
            current = sample(True)[3]
            changed += current != previous
            previous = current
            if time.monotonic() - start >= 3:
                raise AssertionError('animation did not resume')
        print('two_changes_after_map_ms', round(1000 * (time.monotonic() - start)), flush=True)
    else:
        time.sleep(.5)
    resumed = interval('remapped', 4)
    for changes, _, _ in (active, late, resumed):
        assert (changes >= 2 if profile == 'normal' else changes == 0), (profile, changes)
    # Leave room for background services, but catch frame-rate polling even on
    # a fast CPU. Ignore the two-second transition when applying the limits.
    for _, cpu, rate in (hidden, settled):
        assert cpu < 5 and rate < 30, (profile, cpu, rate)
finally:
    app.terminate()
    try:
        app.wait(timeout=8)
    except subprocess.TimeoutExpired:
        app.kill()
        app.wait()
