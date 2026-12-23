"""Production Breeze shell, real local storage and input, private display/network.

No devices, installed apps, live accounts or remote data are accessed. Optional
--artifacts keeps the build and the streamed state log outside the repository.
"""
import argparse
import json
import os
from pathlib import Path
import select
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--artifacts', type=Path)
parser.add_argument('--image', type=Path, help='Explicit prebuilt fixture image for input-runner development')
parser.add_argument('--capture', action='store_true', help='Capture only the private test window on failure')
parser.add_argument('--case', choices=('account', 'floating', 'all'), default='all')
args = parser.parse_args()
env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0')
for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
    env.pop(key, None)


def stop(process):
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=10)


with tempfile.TemporaryDirectory(prefix='breeze-navigation-') as temporary:
    data = Path(temporary)
    artifacts = args.artifacts or data
    artifacts.mkdir(parents=True, exist_ok=True)
    image = args.image.resolve() if args.image else artifacts / 'session-navigation'
    if not args.image:
        subprocess.run(['../../ziran/ziran', 'build', 'session-navigation.test.tsx',
                        '--target', 'native', '-o', image], cwd=root, env=env, check=True)
    store = data / 'ziran/breeze'
    store.mkdir(parents=True)
    (store / 'isolated-navigation').write_text('1')
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    env.update(HOME=str(data), XDG_CONFIG_HOME=str(data), XDG_DATA_HOME=str(data),
               XDG_CACHE_HOME=str(data), XDG_RUNTIME_DIR=str(data), XMODIFIERS='@im=none')
    with subprocess.Popen(['Xvfb', '-displayfd', '1', '-screen', '0', '1024x800x24',
                           '-nolisten', 'tcp'], env=env, stdout=subprocess.PIPE,
                          text=True) as display:
        try:
            env['DISPLAY'] = ':' + str(int(display.stdout.readline()))
            with (artifacts / 'state.log').open('wb') as log, subprocess.Popen(
                ['../../ziran/tools/refuse-user-data', 'unshare', '-Urn', 'stdbuf', '-oL', image], cwd=root, env=env,
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT
            ) as app:
                state = {}
                pending = b''

                def wait(predicate, description, timeout=15):
                    global state, pending
                    deadline = time.monotonic() + timeout
                    while time.monotonic() < deadline:
                        if predicate(state):
                            return state
                        if not select.select([app.stdout], [], [], .1)[0]:
                            continue
                        chunk = os.read(app.stdout.fileno(), 16384)
                        if not chunk:
                            break
                        log.write(chunk)
                        log.flush()
                        pending += chunk
                        while b'\n' in pending:
                            line, pending = pending.split(b'\n', 1)
                            if line.startswith(b'BREEZE_STATE '):
                                state = json.loads(line[len(b'BREEZE_STATE '):])
                            elif line:
                                print(line.decode(errors='replace'), flush=True)
                    raise AssertionError(f'{description}; last state: {state}')

                def visible(element):
                    return lambda value: element in value.get('visible', {})

                def xdo(*arguments):
                    return subprocess.check_output(['xdotool', *map(str, arguments)],
                                                   env=env, text=True).strip()

                def click(element):
                    box = wait(visible(element), f'{element} is visible')['visible'][element]
                    xdo('mousemove', '--window', window,
                        round(box['x'] + box['width'] / 2),
                        round(box['y'] + box['height'] / 2), 'click', 1)

                def start():
                    click('fixture-start')
                    wait(lambda s: s.get('running') and visible('practice-meditation-exit')(s),
                         'Practice runner opens')
                    assert not visible('breeze-bottom-nav')(state), 'Fullscreen navigation hidden'

                def home():
                    wait(lambda s: not s.get('running') and visible('practice-home-carousel')(s),
                         'Account change resets Practice to its home')

                def habits():
                    click('breeze-tab-habits')
                    wait(lambda s: s.get('tab') == 'habits' and
                         visible('add-habit-trigger')(s), 'Habits opens')

                def add_habit(name):
                    click('add-habit-trigger')
                    click('add-habit-item-quick')
                    click('edit-name')
                    xdo('type', '--clearmodifiers', '--delay', 15, name)
                    click('save-habit')
                    wait(lambda s: bool(s.get('firstDay')) and
                         not visible('save-habit')(s), 'Local habit persists')

                def accounts():
                    click('fixture-reminders')
                    wait(visible('breeze-break-reading'), 'local reminder preferences open')
                    assert not state['reminders']['enabled'], 'new guest reminders default disabled'
                    click('breeze-break-reading')
                    wait(lambda s: s['reminders']['reading'], 'guest preference is saved locally')
                    habits()
                    wait(lambda s: bool(s.get('firstDay')), 'Guest starter habits open offline')
                    click('breeze-tab-practice')
                    home()
                    start()
                    click('fixture-create')
                    wait(lambda s: s.get('receipt') == 'account-written', 'Account create commits')
                    wait(lambda s: bool(s.get('owner')), 'Fullscreen sees newly created account')
                    wait(lambda s: s['reminders']['identity'].startswith('owner-') and
                         not s['reminders']['reading'] and not s['reminders']['enabled'],
                         'new account reminders do not inherit guest preferences')
                    home()
                    owner, original = state['owner'], state['node']
                    habits()
                    wait(lambda s: not s.get('firstDay'), 'Guest habits stay out of signed account')
                    add_habit('First node local habit')
                    click('breeze-tab-practice')
                    home()
                    start()
                    click('fixture-node')
                    wait(lambda s: s.get('receipt') == 'node-written' and
                         s.get('node') == 'https://waozi.xyz', 'Fullscreen sees preferred-node write')
                    home()
                    assert state['owner'] == owner
                    habits()
                    wait(lambda s: not s.get('firstDay'), 'First-node records stay out of second node')
                    add_habit('Second node local habit')
                    click('fixture-original-node')
                    wait(lambda s: s.get('node') == original and bool(s.get('firstDay')),
                         'Returning to the original node restores its local habits')
                    click('breeze-tab-practice')
                    home()
                    start()
                    click('fixture-signout')
                    wait(lambda s: s.get('receipt') == 'account-written' and
                         s.get('owner') == '', 'Fullscreen sees sign-out')
                    home()
                    habits()
                    wait(lambda s: bool(s.get('firstDay')), 'Sign-out restores local guest habits')
                    wait(lambda s: s['reminders']['identity'] == 'local-guest' and
                         s['reminders']['reading'] and not s['reminders']['enabled'],
                         'sign-out restores guest reminder preferences')
                    print('PASS Breeze guest/account reminder preference isolation', flush=True)
                    print('PASS Breeze fullscreen account create/node/sign-out and local Habits isolation', flush=True)

                def floating():
                    start()
                    click('fixture-habits')
                    wait(lambda s: s.get('mini') and s.get('running') and
                         s.get('tab') == 'habits' and visible('breeze-expand-practice')(s),
                         'Practice continues in the floating player')
                    click('breeze-expand-practice')
                    wait(lambda s: not s.get('mini') and s.get('tab') == 'practice' and
                         s.get('running'), 'Floating player expands into the same runner')
                    print('PASS Breeze floating player navigation', flush=True)

                try:
                    wait(lambda s: s.get('status') == 'ok' and
                         visible('practice-home-carousel')(s), 'Guest home opens')
                    window = xdo('search', '--name', '^Breeze isolated session navigation$').splitlines()[0]
                    if args.case != 'floating':
                        accounts()
                    if args.case != 'account':
                        floating()
                except BaseException:
                    if args.capture and 'window' in globals():
                        subprocess.run(['import', '-window', window, artifacts / 'failure.png'], env=env)
                    raise
                finally:
                    stop(app)
        finally:
            stop(display)
