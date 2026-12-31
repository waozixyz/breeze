"""Run with private-app and the native tests/backup-shell.test.tsx binary."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

assert os.environ['HARMONY_DESKTOP_RECOVERY'] == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
assert {line.split(':')[0].strip() for line in Path('/proc/self/net/dev').read_text().splitlines()[2:]} == {'lo'}
store = Path(os.environ['XDG_DATA_HOME']) / 'ziran/breeze'
store.mkdir(parents=True, exist_ok=True)
(store / 'guide').write_text('{"version":1,"step":3,"done":true}')
observation = store / 'test-observation'


def wait_for(control, closed=False):
    deadline = time.monotonic() + 25
    state = {}
    while time.monotonic() < deadline:
        assert app.poll() is None, app.returncode
        try:
            state = json.loads(observation.read_text())['pairing']
        except (OSError, ValueError):
            time.sleep(.1)
            continue
        assert not state.get('relay'), state
        if control == 'send' and state.get('send'):
            assert state['local'] and not state['enabled'], state
        if state.get(control) and state[control]['width'] > 0 and (not closed or not state.get('submit')):
            return state[control]
        time.sleep(.1)
    raise AssertionError((control, state))


def click(control):
    box = wait_for(control)
    for _ in range(12):
        if 30 < box['y'] < 650:
            break
        subprocess.run(['xdotool', 'search', '--onlyvisible', '--name', '^Isolated Breeze backup$',
                        'windowfocus', '--sync', 'mousemove', '--window', '%@', '360', '520',
                        'click', '5' if box['y'] >= 650 else '4'], check=True)
        time.sleep(.4)
        box = wait_for(control)
    assert 30 < box['y'] < 650, box
    time.sleep(.25)
    subprocess.run(['xdotool', 'search', '--onlyvisible', '--name', '^Isolated Breeze backup$',
                    'windowfocus', '--sync', 'mousemove', '--window', '%@',
                    str(round(box['x'] + box['width'] / 2)), str(round(box['y'] + box['height'] / 2)),
                    'click', '1'], check=True)


for mode in ('lan', 'lan-import', 'lan-restart'):
    observation.unlink(missing_ok=True)
    (store / 'backup-case').write_text(mode)
    app = subprocess.Popen([sys.argv[1]], stdout=subprocess.DEVNULL,
                           env=dict(os.environ, ZIRAN_ASSETS_BESIDE_EXECUTABLE='1'))
    try:
        if mode == 'lan':
            click('receive')
            wait_for('submit')
            click('back')
            wait_for('receive', closed=True)
        else:
            wait_for('send')
            time.sleep(.5)
            wait_for('send')
        print('PASS Breeze profile', mode)
    finally:
        app.terminate()
        app.wait(timeout=10)
