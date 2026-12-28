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
parser.add_argument('--case', choices=('account', 'floating', 'cursor', 'all'), default='all')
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
        subprocess.run(['../../ziran/ziran/ziran', 'build', 'tests/session-navigation.test.tsx',
                        '--target', 'native', '-o', image], cwd=root, env=env, check=True)
        subprocess.run(['python3', '../practice/figure/pack-models.py', 'assets/figure',
                        image.parent / 'assets/figure'], cwd=root, env=env, check=True)
    env['ZIRAN_ASSETS_BESIDE_EXECUTABLE'] = '1'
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
                ['../../ziran/ziran/tools/refuse-user-data', 'unshare', '-Urn', 'stdbuf', '-oL', image], cwd=root, env=env,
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

                def cursors():
                    import ctypes
                    from Xlib import Xcursorfont, display as xdisplay
                    server = xdisplay.Display(env['DISPLAY'])
                    server.xfixes_query_version()

                    def image():
                        cursor = server.xfixes_get_cursor_image(server.screen().root)
                        return cursor.xhot, cursor.yhot, tuple(cursor.cursor_image)

                    # Sample this display's own cursor theme outside the app.
                    xdo('mousemove', 1020, 798)
                    shapes = {}
                    lib = ctypes.CDLL('libX11.so.6')
                    lib.XOpenDisplay.restype = ctypes.c_void_p
                    client = ctypes.c_void_p(lib.XOpenDisplay(env['DISPLAY'].encode()))
                    assert client.value
                    try:
                        for name in ('left_ptr', 'hand2', 'xterm', 'sb_h_double_arrow'):
                            cursor = lib.XCreateFontCursor(client, getattr(Xcursorfont, name))
                            lib.XDefineCursor(client, server.screen().root.id, cursor)
                            lib.XSync(client, 0)
                            shapes[name] = image()
                    finally:
                        lib.XCloseDisplay(client)
                    assert len(set(shapes.values())) == len(shapes)

                    def hover(element, expected='hand2'):
                        box = wait(visible(element), element)['visible'][element]
                        xdo('mousemove', '--window', window,
                            round(box['x'] + box['width'] / 2),
                            round(box['y'] + box['height'] / 2))
                        deadline = time.monotonic() + 3
                        while time.monotonic() < deadline:
                            time.sleep(.08)
                            actual = image()
                            if actual == shapes[expected]:
                                print(element, expected, flush=True)
                                return
                        found = next((k for k, v in shapes.items() if v == actual), actual[:2])
                        raise AssertionError(f'{element} {box}: expected {expected}, got {found}')

                    hover('fixture-card-icon')
                    hover('fixture-disabled', 'left_ptr')
                    hover('fixture-explicit', 'sb_h_double_arrow')
                    hover('practice-start-whm')
                    hover('breeze-tab-habits')
                    habits()
                    hover('add-habit-trigger')
                    click('add-habit-trigger')
                    hover('add-habit-item-quick')
                    click('add-habit-item-quick')
                    hover('edit-name', 'xterm')
                    click('edit-name')
                    xdo('windowfocus', window)
                    xdo('type', '--clearmodifiers', '--delay', 30, 'Evening stroll')
                    hover('save-habit')
                    click('save-habit')
                    wait(lambda s: not visible('save-habit')(s), 'Habit saved')
                    hover('breeze-tab-practice')
                    click('breeze-tab-practice')
                    home()
                    start()
                    hover('practice-meditation-exit')
                    click('practice-meditation-exit')
                    hover('practice-meditation-exit-discard')
                    click('practice-meditation-exit-discard')
                    home()
                    server.close()

                def lumi_habits(expected):
                    before = state['receipt']
                    click('fixture-lumi')
                    result = wait(lambda s: s['receipt'] != before and s['receipt'].startswith('['),
                                  'Lumi reads saved data from current node')
                    habits, routines = map(json.loads, json.loads(result['receipt']))
                    assert [row['name'] for row in habits['items']] == [expected], habits
                    assert isinstance(routines.get('items'), list), routines

                def accounts():
                    click('fixture-reminders')
                    wait(visible('breeze-break-reading'), 'local reminder preferences open')
                    assert not state['reminders']['enabled'], 'new guest reminders default disabled'
                    click('breeze-break-reading')
                    wait(lambda s: s['reminders']['reading'], 'guest preference is saved locally')
                    click("breeze-app-back")
                    wait(visible("breeze-account"), "Back returns to the launcher")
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
                    lumi_habits('First node local habit')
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
                    lumi_habits('Second node local habit')
                    click('fixture-original-node')
                    wait(lambda s: s.get('node') == original and bool(s.get('firstDay')),
                         'Returning to the original node restores its local habits')
                    lumi_habits('First node local habit')
                    print('PASS Lumi reads scoped habits and routines across node switches', flush=True)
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
                    from Xlib import X, display as xdisplay, protocol
                    server = xdisplay.Display(env['DISPLAY'])
                    root_window = server.screen().root
                    main = server.create_resource_object('window', int(window))

                    def pictures():
                        return [w for w in root_window.query_tree().children
                                if w.id != main.id and w.get_attributes().map_state == X.IsViewable
                                and w.get_wm_name() == main.get_wm_name()]

                    def player(opened):
                        for _ in range(60):
                            windows = pictures()
                            if len(windows) == int(opened):
                                return windows[0] if opened else None
                            time.sleep(.05)
                        raise AssertionError(f'Expected {int(opened)} separate players, got {windows}')

                    def minimize():
                        click('fixture-habits')
                        wait(lambda s: s.get('mini') and s.get('running') and
                             s.get('tab') == 'habits' and visible('breeze-expand-practice')(s),
                             'Practice continues in the floating player')
                        pip = player(True)
                        assert pip.get_wm_protocols() and server.intern_atom('WM_DELETE_WINDOW') in pip.get_wm_protocols()
                        assert server.intern_atom('_NET_WM_STATE_ABOVE') in pip.get_full_property(
                            server.intern_atom('_NET_WM_STATE'), X.AnyPropertyType).value
                        for _ in range(50):
                            box = pip.get_geometry()
                            pixels = pip.get_image(0, 0, box.width, box.height, X.ZPixmap, 0xffffffff).data
                            if len(set(pixels)) > 20:
                                break
                            time.sleep(.05)
                        else:
                            raise AssertionError('The separate window has no rendered controls')
                        return pip

                    def control(element):
                        boxes = wait(visible(element), element)['visible']
                        box, parent = boxes[element], boxes['breeze-mini-player']
                        x = round(box['x'] - parent['x'] + box['width'] / 2)
                        y = round(box['y'] - parent['y'] + box['height'] / 2)
                        xdo('mousemove', '--window', pip.id, x, y, 'click', 1)

                    start()
                    pip = minimize()
                    box = pip.get_geometry()
                    target_x, target_y = 750, 100
                    xdo('mousemove', '--window', pip.id, box.width // 2, box.height // 2,
                        'mousedown', 1, 'sleep', '.25', 'mousemove',
                        target_x + box.width // 2, target_y + box.height // 2,
                        'sleep', '.15', 'mouseup', 1)
                    moved = pip.get_geometry()
                    assert (moved.x, moved.y) == (target_x, target_y), 'Drag must move the separate window'
                    main.unmap()
                    server.sync()
                    assert player(True).id == pip.id
                    def frame():
                        return pip.get_image(0, 0, box.width, box.height, X.ZPixmap, 0xffffffff).data
                    first = frame()
                    for _ in range(30):
                        time.sleep(.1)
                        if first != frame():
                            break
                    else:
                        raise AssertionError('Practice stopped updating while the main window was hidden')
                    pip.send_event(protocol.event.ClientMessage(
                        window=pip, client_type=server.intern_atom('WM_PROTOCOLS'),
                        data=(32, [server.intern_atom('WM_DELETE_WINDOW'), X.CurrentTime, 0, 0, 0])))
                    server.sync()
                    control('practice-mini-exit-cancel')
                    wait(lambda s: s.get('running') and not visible('practice-mini-exit-cancel')(s),
                         'Cancel keeps the running practice in its own window')
                    assert player(True).id == pip.id
                    control('breeze-expand-practice')
                    wait(lambda s: not s.get('mini') and s.get('tab') == 'practice' and
                         s.get('running'), 'Floating player expands into the same runner')
                    player(False)
                    assert main.get_attributes().map_state == X.IsViewable, 'Expand restores Breeze'
                    pip = minimize()
                    control('breeze-hide-practice')
                    control('practice-mini-exit-confirm')
                    wait(lambda s: not s.get('mini') and not s.get('running') and s.get('tab') == 'habits',
                         'End closes only the player')
                    player(False)
                    assert main.get_attributes().map_state == X.IsViewable
                    server.close()
                    print('PASS separate Practice window, drag, hidden playback, WM close/cancel, restore, reopen and end', flush=True)

                try:
                    wait(lambda s: s.get('status') == 'ok' and
                         visible('practice-home-carousel')(s), 'Guest home opens')
                    window = xdo('search', '--name', '^Breeze isolated session navigation$').splitlines()[0]
                    if args.case in ('cursor', 'all'):
                        cursors()
                    if args.case in ('account', 'all'):
                        accounts()
                    if args.case in ('floating', 'all'):
                        floating()
                except BaseException:
                    if args.capture and 'window' in globals():
                        subprocess.run(['import', '-window', window, artifacts / 'failure.png'], env=env)
                    raise
                finally:
                    stop(app)
        finally:
            stop(display)
