"""Drive the production keyboard handlers in an isolated X11 window manager.

Build app.tsx --target native -o build/fullscreen-check, then
python3 ../practice/figure/pack-models.py assets/figure build/assets/figure
../../ziran/ziran/tools/private-app python3 tests/check-fullscreen.py build/fullscreen-check
"""
import os
from pathlib import Path
import subprocess
import sys
import time

assert os.environ['HARMONY_DESKTOP_RECOVERY'] == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
base = Path(os.environ['XDG_DATA_HOME'])
assert base.parent == Path.home().parent
profile = base / 'ziran/breeze'
profile.mkdir(parents=True, exist_ok=True)
(profile / 'guide').write_text('{"version":1,"step":3,"done":true}')


def output(*args):
    return subprocess.run(args, capture_output=True, text=True, timeout=5).stdout.strip()


def wait(test, message):
    end = time.monotonic() + 10
    while time.monotonic() < end:
        match = test()
        if match:
            return match
        time.sleep(.15)
    raise AssertionError(message)


def stop(proc):
    proc.terminate()
    try:
        proc.wait(4)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()


wm = subprocess.Popen(['xfwm4', '--compositor=off'])
try:
    wait(lambda: 'window id #' in output('xprop', '-root', '_NET_SUPPORTING_WM_CHECK'), 'no WM')
    app = subprocess.Popen([sys.argv[1]], env=dict(os.environ, ZIRAN_ASSETS_BESIDE_EXECUTABLE='1'))
    try:
        win = wait(lambda: output('xdotool', 'search', '--onlyvisible', '--name',
                                  '^Inner Breeze$'), 'no fixture')
        print('Window owner', output('xprop', '-id', win, '_NET_WM_PID'))
        assert output('xdotool', 'getwindowpid', win) == str(app.pid)
        subprocess.run(['xdotool', 'windowactivate', '--sync', win], check=True, timeout=6)
        time.sleep(2)
        assert output('xdotool', 'getwindowfocus') == win
        for key, expected in [('F11', True), ('Escape', False), ('F11', True), ('F11', False)]:
            subprocess.run(['xdotool', 'key', key], check=True)
            wait(lambda: ('_NET_WM_STATE_FULLSCREEN' in output('xprop', '-id', win, '_NET_WM_STATE')) == expected,
                 f'{key} fullscreen={expected}')
            assert app.poll() is None
            print('PASS', key, expected)
    finally:
        stop(app)
finally:
    stop(wm)
