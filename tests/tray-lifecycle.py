"""Real Breeze tray protocol and X11 input on a private bus/display/network.

Only generated local state is used. Requires Gio (system Python), Xvfb,
xdotool, xwininfo, ImageMagick and Tesseract. No installed app is launched.
"""
import argparse
import ctypes
import json
import os
from pathlib import Path
import re
import select
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
WATCHER = 'org.kde.StatusNotifierWatcher'
ITEM = 'org.kde.StatusNotifierItem'
MENU = 'com.canonical.dbusmenu'


def stop(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=10)


def isolated(image, artifacts, reminders=False):
    from gi.repository import Gio, GLib

    # A protocol test host, not the owner's desktop panel. No bus activation
    # directories are configured and the entire run has no external network.
    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    context = GLib.MainContext.default()
    registration = []
    xml = """<node><interface name='org.kde.StatusNotifierWatcher'>
      <method name='RegisterStatusNotifierItem'><arg type='s' direction='in'/></method>
      <property name='IsStatusNotifierHostRegistered' type='b' access='read'/>
      <signal name='StatusNotifierHostRegistered'/>
      <signal name='StatusNotifierHostUnregistered'/>
    </interface></node>"""

    def method(connection, sender, path, interface, name, parameters, invocation):
        assert name == 'RegisterStatusNotifierItem'
        registration.append(parameters.unpack()[0])
        invocation.return_value(None)

    object_id = bus.register_object(
        '/StatusNotifierWatcher', Gio.DBusNodeInfo.new_for_xml(xml).interfaces[0],
        method, lambda *unused: GLib.Variant('b', True), None)

    def call(destination, path, interface, method, parameters=None):
        return bus.call_sync(destination, path, interface, method, parameters,
                             None, Gio.DBusCallFlags.NONE, 3000, None)

    def own_host(own):
        result = call('org.freedesktop.DBus', '/org/freedesktop/DBus',
                      'org.freedesktop.DBus', 'RequestName' if own else 'ReleaseName',
                      GLib.Variant('(su)', (WATCHER, 0)) if own else
                      GLib.Variant('(s)', (WATCHER,))).unpack()[0]
        assert result == 1, ('private host ownership', own, result)

    own_host(True)
    # WM_DELETE_WINDOW is a close request, unlike destroying the X11 window.
    class MessageData(ctypes.Union):
        _fields_ = [('b', ctypes.c_char * 20), ('s', ctypes.c_short * 10),
                    ('l', ctypes.c_long * 5)]

    class ClientMessage(ctypes.Structure):
        _fields_ = [('type', ctypes.c_int), ('serial', ctypes.c_ulong),
                    ('send_event', ctypes.c_int), ('display', ctypes.c_void_p),
                    ('window', ctypes.c_ulong), ('message_type', ctypes.c_ulong),
                    ('format', ctypes.c_int), ('data', MessageData)]

    class XEvent(ctypes.Union):
        _fields_ = [('client', ClientMessage), ('padding', ctypes.c_long * 24)]

    x11 = ctypes.CDLL('libX11.so.6')
    x11.XOpenDisplay.argtypes, x11.XOpenDisplay.restype = [ctypes.c_char_p], ctypes.c_void_p
    x11.XInternAtom.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int]
    x11.XInternAtom.restype = ctypes.c_ulong
    x11.XSendEvent.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int,
                              ctypes.c_long, ctypes.POINTER(XEvent)]
    x11.XFlush.argtypes = [ctypes.c_void_p]
    x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
    xdisplay = x11.XOpenDisplay(None)
    assert xdisplay, 'private X11 connection'

    def close_window(window):
        event = XEvent()
        event.client.type = 33
        event.client.display = xdisplay
        event.client.window = int(window)
        event.client.message_type = x11.XInternAtom(xdisplay, b'WM_PROTOCOLS', 0)
        event.client.format = 32
        event.client.data.l[0] = x11.XInternAtom(xdisplay, b'WM_DELETE_WINDOW', 0)
        assert x11.XSendEvent(xdisplay, int(window), 0, 0, ctypes.byref(event))
        x11.XFlush(xdisplay)

    app = None
    saved_daily = None
    try:
        for launch in range(2):
            state, pending = {}, b''
            with (artifacts / f'lifecycle-{launch}.log').open('wb') as log:
                app = subprocess.Popen([ROOT / '../../ziran/ziran/tools/refuse-user-data', 'stdbuf', '-oL', image], cwd=ROOT,
                                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)

                def pump():
                    nonlocal state, pending
                    while context.pending():
                        context.iteration(False)
                    if select.select([app.stdout], [], [], .02)[0]:
                        chunk = os.read(app.stdout.fileno(), 16384)
                        log.write(chunk)
                        log.flush()
                        pending += chunk
                        while b'\n' in pending:
                            line, pending = pending.split(b'\n', 1)
                            if line.startswith(b'BREEZE_STATE '):
                                state = json.loads(line[len(b'BREEZE_STATE '):])

                def wait(predicate, description, timeout=15):
                    deadline = time.monotonic() + timeout
                    while time.monotonic() < deadline:
                        pump()
                        exited = app.poll() is not None
                        if predicate():
                            return
                        if exited:
                            raise AssertionError(f'{description}: app exited {app.returncode}')
                    raise AssertionError(f'{description}; last state {state}')

                def visible(element):
                    return element in state.get('visible', {})

                def xdo(*arguments):
                    return subprocess.check_output(['xdotool', *map(str, arguments)],
                                                   text=True).strip()

                def click(element):
                    wait(lambda: visible(element), f'{element} visible')
                    box = state['visible'][element]
                    xdo('mousemove', '--window', window,
                        round(box['x'] + box['width'] / 2),
                        round(box['y'] + box['height'] / 2), 'click', 1)

                def mapped():
                    info = subprocess.check_output(['xwininfo', '-id', window], text=True)
                    return 'Map State: IsViewable' in info

                def item_call(interface, method, parameters=None):
                    return call(registration[-1], '/MenuBar' if interface == MENU else
                                '/StatusNotifierItem', interface, method, parameters)

                def entries():
                    layout = item_call(MENU, 'GetLayout',
                                       GLib.Variant('(iias)', (0, -1, []))).unpack()[1]
                    found = {}

                    def walk(node, parent=''):
                        number, properties, children = node
                        path = parent
                        if 'label' in properties:
                            path = (parent + '/' if parent else '') + properties['label']
                            found[path] = (number, properties)
                        for child in children:
                            walk(child, path)
                    walk(layout)
                    return found

                def menu(label):
                    wait(lambda: label in entries(), f'tray entry {label}')
                    number, properties = entries()[label]
                    assert properties.get('enabled', True), label
                    item_call(MENU, 'Event', GLib.Variant('(isvu)',
                              (number, 'clicked', GLib.Variant('i', 0), 0)))

                def activate():
                    item_call(ITEM, 'Activate', GLib.Variant('(ii)', (0, 0)))

                def image_text(element, name, digits=False, psm='7'):
                    box = state['visible'][element]
                    path = artifacts / f'{name}.png'
                    x, y, width, height = box['x'], box['y'], box['width'], box['height']
                    if digits:
                        # Read the visible value, excluding the circular track.
                        x, y = x + width * .15, y + height * .38
                        width, height = width * .7, height * .24
                    geometry = f'{round(width)}x{round(height)}+{round(x)}+{round(y)}'
                    subprocess.run(['import', '-window', window, '-crop', geometry,
                                    '+repage', path], check=True)
                    command = ['tesseract', path, 'stdout', '--psm', psm]
                    if digits:
                        command += ['-c', 'tessedit_char_whitelist=0123456789ms']
                    return subprocess.check_output(command, text=True, stderr=subprocess.DEVNULL).strip()

                def timer(name):
                    # Layout publishes bounds before the first rendered swap. A
                    # remapped X11 window can also expose its old contents briefly.
                    deadline = time.monotonic() + 3
                    while True:
                        text = image_text('practice-meditation-circle', name, True)
                        match = re.fullmatch(r'(\d{1,3})m\s*([0-5]\d)s', text)
                        if match:
                            return int(match[1]) * 60 + int(match[2])
                        if time.monotonic() >= deadline:
                            raise AssertionError(('read real rendered meditation timer', text))
                        pump()

                wait(lambda: state.get('status') == 'ok' and visible('practice-home-carousel'),
                     'local guest home')
                window = xdo('search', '--name', '^Breeze isolated session navigation$').splitlines()[0]
                if launch:
                    if reminders:
                        wait(lambda: state['reminders']['identity'] == 'local-guest' and
                             state['reminders']['limit'] == 60,
                             'reopened identity restores its reminder record')
                        assert not state['reminders']['enabled'], 'disabled reminder option survives reopen'
                        assert state['reminders']['dailyActive'] == saved_daily, (
                            'daily activity survives Exit/reopen', saved_daily, state['reminders'])
                        assert state['reminders']['mode'] == 'normal', 'temporary mode resets on reopen'
                        print('PASS disabled reminder settings and daily activity survive Exit/reopen', flush=True)
                    click('breeze-tab-habits')
                    wait(lambda: state.get('firstDay'), 'saved habit survives clean Exit and reopen')
                    # No host: an ordinary close must exit, not strand the app.
                    close_window(window)
                    wait(lambda: app.poll() is not None, 'no-host close exits')
                    assert app.returncode == 0
                    print('PASS saved local habit survives Exit/reopen; no-host close exits', flush=True)
                    continue

                wait(lambda: bool(registration), 'native indicator registers')
                wait(lambda: 'Hide Inner Breeze' in entries(), 'native menu opens')
                click('breeze-tab-habits')
                click('add-habit-trigger')
                click('add-habit-item-quick')
                click('edit-name')
                xdo('type', '--clearmodifiers', '--delay', 15, 'Tray draft preserved')
                close_window(window)
                wait(lambda: not mapped(), 'close hides to notification host')
                activate()
                wait(mapped, 'indicator restores draft window')
                assert visible('edit-name')
                # The restored window can show empty contents until its next frame.
                deadline = time.monotonic() + 5
                while 'Tray draft preserved' not in (text := image_text('edit-name', 'restored-draft')):
                    assert time.monotonic() < deadline, ('restored draft', text)
                    pump()
                click('save-habit')
                wait(lambda: not visible('save-habit'), 'restored draft saves locally')
                print('PASS window close/indicator restore retains actual habit draft', flush=True)

                if reminders:
                    menu('Break reminders')
                    click('breeze-break-enabled')
                    wait(lambda: state.get('reminders', {}).get('enabled'),
                         'actual settings switch enables local reminders')
                    assert not state['reminders']['status'], state['reminders']
                    assert state['reminders']['identity'] == 'local-guest', state['reminders']
                    assert state['reminders']['limit'] == 60, state['reminders']
                    deadline = time.monotonic() + 10
                    moves = 0
                    while time.monotonic() < deadline and state['reminders']['index'] != 2:
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        until = time.monotonic() + .4
                        while time.monotonic() < until:
                            pump()
                    wait(lambda: state['reminders']['index'] == 2 and visible('breeze-break-done'),
                         'restored daily activity reaches its limit on real input')
                    text = image_text('breeze-break-notice', 'daily-limit-notice', psm='11')
                    assert 'daily activity limit' in ' '.join(text.lower().split()) and 'done' in text.lower(), text
                    click('breeze-break-done')
                    wait(lambda: state['reminders']['index'] < 0, 'actual Daily Done closes notice')
                    assert state['reminders']['dailyTaken'] == 1
                    print('PASS actual Daily Done clears restored near-limit progress', flush=True)
                    menu('Break reminders')
                    click('breeze-break-quiet')
                    wait(lambda: state['reminders']['mode'] == 'quiet', 'quiet action applies')
                    text = image_text('breeze-break-mode', 'quiet-mode', psm='7')
                    assert 'quiet' in text.lower(), text
                    quiet_daily = state['reminders']['dailyActive']
                    deadline = time.monotonic() + 3
                    moves = 0
                    while time.monotonic() < deadline:
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        pump()
                    assert state['reminders']['dailyActive'] > quiet_daily, state['reminders']
                    click('breeze-break-suspend')
                    wait(lambda: state['reminders']['mode'] == 'suspended', 'suspend action applies')
                    suspended_daily = state['reminders']['dailyActive']
                    deadline = time.monotonic() + 3
                    moves = 0
                    while time.monotonic() < deadline:
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        pump()
                    assert state['reminders']['dailyActive'] == suspended_daily, state['reminders']
                    text = image_text('breeze-break-mode', 'suspended-mode', psm='7')
                    assert 'suspend' in text.lower(), text
                    click('breeze-break-resume')
                    wait(lambda: state['reminders']['mode'] == 'normal', 'manual resume action applies')
                    assert state['reminders']['enabled'] and state['reminders']['modeUntil'] == 0
                    print('PASS real quiet/suspend/resume controls, OCR and suspended input exclusion', flush=True)
                    click('breeze-tab-habits')
                    click('add-habit-trigger')
                    click('add-habit-item-quick')
                    click('edit-name')
                    xdo('type', '--clearmodifiers', '--delay', 15, 'Break preserves draft')
                    menu('Hide Inner Breeze')
                    wait(lambda: not mapped(), 'reminder test hides actual draft')
                    started = time.monotonic()
                    deadline = started + 95
                    moves = 0
                    # Another X client supplies real desktop input while the
                    # application window is hidden. Never use the owner's X server.
                    while time.monotonic() < deadline and not mapped():
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        until = time.monotonic() + .4
                        while time.monotonic() < until:
                            pump()
                    assert mapped(), ('due reminder must restore hidden window', state)
                    wait(lambda: visible('breeze-break-notice'), 'actual break notice renders')
                    assert time.monotonic() - started >= 50, 'no fabricated/accelerated clock'
                    assert state['reminders']['index'] == 0
                    assert visible('edit-name'), 'reminder must retain the underlying draft'
                    text = image_text('breeze-break-notice', 'actual-break-notice', psm='11')
                    wait(lambda: visible('breeze-break-countdown') and
                         visible('breeze-break-postpone') and visible('breeze-break-skip'),
                         'actual countdown and reminder actions render')
                    assert 'step away from the desktop' in ' '.join(text.lower().split()) and 'postpone' in text.lower() and 'skip' in text.lower(), text
                    assert '[object Object]' not in text, text
                    assert not visible('breeze-break-start') and not visible('breeze-break-done'), (
                        'a timed short rest must not expose prompt/daily-only actions', state)
                    click('breeze-break-postpone')
                    wait(lambda: not visible('breeze-break-notice'), 'actual Postpone action closes notice')
                    # An actual two-second postponement exercises the action
                    # without replacing the one-minute activity interval.
                    deadline = time.monotonic() + 10
                    while time.monotonic() < deadline and not visible('breeze-break-notice'):
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        until = time.monotonic() + .4
                        while time.monotonic() < until:
                            pump()
                    assert visible('breeze-break-notice'), 'postponed notice returns'
                    print('PASS actual Postpone action closes and returns the notice', flush=True)
                    click('breeze-break-skip')
                    wait(lambda: not visible('breeze-break-notice'), 'actual Skip action closes notice')
                    assert state['reminders']['skipped'] == 1
                    print('PASS actual Skip action closes the notice and records the skip', flush=True)
                    menu('Hide Inner Breeze')
                    wait(lambda: not mapped(), 'skip preserves draft before next interval')
                    started = time.monotonic()
                    deadline = started + 95
                    while time.monotonic() < deadline and not mapped():
                        xdo('mousemove', str(900 + moves % 2), '700')
                        moves += 1
                        until = time.monotonic() + .4
                        while time.monotonic() < until:
                            pump()
                    assert mapped(), ('short reminder returns after a new full interval', state)
                    assert time.monotonic() - started >= 50
                    wait(lambda: visible('breeze-break-countdown'), 'returning rest shows countdown')
                    wait(lambda: not visible('breeze-break-notice'),
                         'real desktop idle completes short rest', timeout=15)
                    assert state['reminders']['taken'] == 1, state['reminders']
                    assert 'Break preserves draft' in image_text('edit-name', 'break-restored-draft')
                    click('save-habit')
                    wait(lambda: not visible('save-habit'), 'reminder-preserved draft saves')
                    menu('Break reminders')
                    click('breeze-break-enabled')
                    wait(lambda: not state['reminders']['enabled'], 'disable reminders explicitly')
                    saved_daily = state['reminders']['dailyActive']
                    assert saved_daily > 50000, 'real daily activity was recorded'
                    print('PASS actual desktop idle reminder fires hidden after one minute, '
                          'restores unchanged draft, and completes on genuine idle', flush=True)

                menu('Start Practice/Meditation')
                wait(lambda: state.get('running') and visible('practice-meditation-circle'),
                     'tray shortcut starts production runner')
                before = timer('running-before')
                close_window(window)
                wait(lambda: not mapped(), 'running session hides')
                tick = state['tick']
                wait(lambda: state['tick'] >= tick + 3, 'hidden session continues frames')
                start = entries()['Start Practice'][1]
                assert not start.get('enabled', True), 'cannot replace the running session'
                activate()
                wait(mapped, 'restore running session')
                after = timer('running-after')
                assert 2 <= before - after <= 10, ('background timer progresses', before, after)
                assert state.get('running')
                print('PASS running meditation continues hidden and restores unchanged', flush=True)

                click('practice-meditation-pause')
                paused = timer('paused-before')
                menu('Hide Inner Breeze')
                wait(lambda: not mapped(), 'menu hides paused session')
                tick = state['tick']
                wait(lambda: state['tick'] >= tick + 3, 'hidden paused session remains alive')
                menu('Show Inner Breeze')
                wait(mapped, 'menu restores paused session')
                assert timer('paused-after') == paused, 'explicit pause survives hide/restore'
                click('practice-meditation-pause')
                print('PASS explicit pause survives notification-menu hide/show', flush=True)

                menu('Hide Inner Breeze')
                wait(lambda: not mapped(), 'hide before notification-host loss')
                own_host(False)
                wait(mapped, 'losing notification host restores window')
                old = len(registration)
                own_host(True)
                wait(lambda: len(registration) > old, 'native indicator registers with returned host')
                menu('Hide Inner Breeze')
                wait(lambda: not mapped(), 'hide before Quit')
                assert state.get('running')
                name = registration[-1]
                menu('Quit Inner Breeze')
                wait(lambda: app.poll() is not None, 'Quit exits with a running hidden session')
                assert app.returncode == 0, app.returncode
                assert not call('org.freedesktop.DBus', '/org/freedesktop/DBus',
                                'org.freedesktop.DBus', 'NameHasOwner',
                                GLib.Variant('(s)', (name,))).unpack()[0], 'indicator removed on Exit'
                own_host(False)
                print('PASS host-loss recovery/re-registration; hidden running Quit exits cleanly', flush=True)
    finally:
        if app is not None:
            stop(app)
        x11.XCloseDisplay(xdisplay)
        bus.unregister_object(object_id)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--artifacts', type=Path)
    parser.add_argument('--image', type=Path, help='Explicit fixture reuse for Python-runner development only')
    parser.add_argument('--inside', action='store_true', help=argparse.SUPPRESS)
    parser.add_argument('--reminders', action='store_true', help='Also verify a real one-minute desktop reminder')
    args = parser.parse_args()
    if args.inside:
        assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0'
        assert (Path(os.environ['HOME']) / 'ziran/breeze/isolated-navigation').read_text() == '1'
        isolated(args.image, args.artifacts, args.reminders)
        return
    env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0')
    for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
        env.pop(key, None)
    with tempfile.TemporaryDirectory(prefix='breeze-tray-') as temporary:
        data = Path(temporary)
        artifacts = (args.artifacts or data).resolve()
        artifacts.mkdir(parents=True, exist_ok=True)
        image = args.image.resolve() if args.image else artifacts / 'session-navigation'
        if not args.image:
            subprocess.run(['../../ziran/ziran/ziran', 'build', 'tests/session-navigation.test.tsx',
                            '--target', 'native', '-o', image], cwd=ROOT, env=env, check=True)
            subprocess.run(['python3', '../practice/figure/pack-models.py', 'assets/figure',
                            image.parent / 'assets/figure'], cwd=ROOT, env=env, check=True)
        env['ZIRAN_ASSETS_BESIDE_EXECUTABLE'] = '1'
        store = data / 'ziran/breeze'
        store.mkdir(parents=True)
        (store / 'isolated-navigation').write_text('1')
        (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
        if args.reminders:
            timers = [dict(enabled=index != 1, limit=60 if index == 0 else 3600,
                           duration=5 if index == 0 else 600, postpone=2,
                           maxPrompts=0, showSkip=True, showPostpone=True) for index in range(3)]
            timers[2]['duration'] = 0
            (store / 'reminder-options').write_text(json.dumps(dict(options=dict(
                enabled=False, reading=False, microCounts=False, block=0, sounds=False,
                timers=timers), day=int(time.strftime('%Y%m%d')), active=3599000, skipped=False)))
        config = data / 'bus.conf'
        # Managed TMPDIR paths can exceed sockaddr_un's path limit. D-Bus
        # owns/removes its short random socket; app state stays in private HOME.
        config.write_text('''<busconfig><type>session</type><listen>unix:tmpdir=/tmp</listen>
          <auth>EXTERNAL</auth><policy context="default"><allow own="*"/>
          <allow send_destination="*"/><allow receive_sender="*"/></policy></busconfig>''')
        env.update(HOME=str(data), XDG_CONFIG_HOME=str(data), XDG_DATA_HOME=str(data),
                   XDG_CACHE_HOME=str(data), XDG_RUNTIME_DIR=str(data), XMODIFIERS='@im=none',
                   XDG_SESSION_TYPE='x11')
        with subprocess.Popen(['Xvfb', '-displayfd', '1', '-screen', '0', '1024x800x24',
                               '-nolisten', 'tcp'], env=env, stdout=subprocess.PIPE, text=True) as display:
            try:
                env['DISPLAY'] = ':' + str(int(display.stdout.readline()))
                subprocess.run(['unshare', '-Urn', 'dbus-run-session', '--config-file', config,
                                '--', '/usr/bin/python3', __file__, '--inside', '--image', image,
                                '--artifacts', artifacts, *(['--reminders'] if args.reminders else [])],
                               cwd=ROOT, env=env, check=True)
            finally:
                stop(display)


if __name__ == '__main__':
    main()
