"""Test the actual dialog and durable pauses. Only inside private-app's network namespace."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

assert os.environ['HARMONY_DESKTOP_RECOVERY'] == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
assert {line.split(':')[0].strip() for line in Path('/proc/self/net/dev').read_text().splitlines()[2:]} == {'lo'}
base = Path(os.environ['XDG_DATA_HOME'])
assert base.parent == Path.home().parent
store = base / 'ziran/breeze'
store.mkdir(parents=True, exist_ok=True)
(store / 'backup-case').write_text('sync')
(store / 'guide').write_text('{"version":1,"step":3,"done":true}')
file = store / 'test-observation'
apps = ['diary', 'practice', 'habits', 'lists']
without_lists = [app for app in apps if app != 'lists']


def wait(check):
    end = time.monotonic() + 25
    state = {}
    while time.monotonic() < end:
        assert process.poll() is None, process.returncode
        try:
            state = json.loads(file.read_text())
            if check(state['sync'], state):
                return state
        except (OSError, ValueError):
            pass
        time.sleep(.08)
    raise AssertionError((state.get('sync'), state.get('data')))


def click(key):
    def button(s, state):
        return (state if key == 'data' else s).get(key, {})
    state = wait(lambda s, st: button(s, st).get('width', 0) > 0)
    b = button(state['sync'], state)
    # The profile can extend under the bottom navigation bar.
    if key == 'data' and b['y'] + b['height'] > 650:
        subprocess.run(['xdotool','search','--onlyvisible','--name','^Isolated Breeze backup$',
                        'windowfocus','--sync','mousemove','--window','%@','360','520',
                        'click','--repeat','3','5'],check=True)
        time.sleep(.5)
        b = wait(lambda s, st: st.get('data', {}).get('y', 760) < 600)['data']
    time.sleep(.2)
    subprocess.run(['xdotool','search','--onlyvisible','--name','^Isolated Breeze backup$',
                    'windowfocus','--sync','mousemove','--window','%@',str(round(b['x']+b['width']/2)),
                    str(round(b['y']+b['height']/2)),'click','1'],check=True)
    time.sleep(.2)


for stage in ['pause', 'cancel', 'confirm', 'restart']:
    file.unlink(missing_ok=True)
    if stage == 'restart':
        # An app this version does not have must not stop sync for the others.
        saved, = (path for path in base.rglob('*') if path.is_file() and path.read_bytes() == b'["diary","lists"]')
        saved.write_text('["diary","lists","routines"]')
    process = subprocess.Popen([sys.argv[1]], stdout=subprocess.DEVNULL,
                               env=dict(os.environ, ZIRAN_ASSETS_BESIDE_EXECUTABLE='1'))
    try:
        expected = apps if stage == 'pause' else without_lists[1:] if stage == 'restart' else apps[1:]
        wait(lambda s, st: s['enabled'] == expected and st.get('data'))
        click('data')
        click('open')
        wait(lambda s, st: s['page'] == 'settings' and s.get('diary') and not s.get('all'))
        if stage == 'restart':
            click('diary')
            click('save')
            wait(lambda s, st: s['enabled'] == without_lists and s['notice'] == 'sync_saved')
            assert saved.read_text() == '["lists","routines"]'
        elif stage == 'pause':
            click('diary')
            click('save')
            wait(lambda s, st: s['enabled'] == apps[1:] and s['notice'] == 'sync_saved')
        else:
            click('clear')
            click('next')
            wait(lambda s, st: s['page'] == 'choose' and s.get('all') and not s.get('diary'))
            click('all' if stage == 'cancel' else 'removeLists')
            click('next')
            wait(lambda s, st: s['page'] == 'confirm' and not s.get('diary') and not s.get('all'))
            click(stage)
            wait(lambda s, st: not s['page'] and s['enabled'] == (apps[1:] if stage == 'cancel' else without_lists[1:]))
        print('PASS', stage, flush=True)
    finally:
        process.terminate()
        process.wait(timeout=10)
