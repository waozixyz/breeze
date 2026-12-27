"""Run with the Moto lock and the offline APK from tests/build-backup-android.sh.

Build tests/android/build-window-check.sh first for --apps, --system-window, --widget,
--split, --yoga or --denied. The last case blocks notifications for the test package.
--yoga checks the hosted Yoga stage, playback buttons and exit dialog.
--tile adds and removes the test package's Quick Settings tile.
"""
from datetime import date, timedelta
from pathlib import Path
import hashlib
import json
import runpy
import sqlite3
import subprocess
import sys
import tempfile
import time

from upgrade_fixture import seed, verify, verify_reminder

h = runpy.run_path(str(Path(__file__).with_name('check-background-android.py')))
adb, shell, pkg, wait = (h[k] for k in ('adb', 'shell', 'pkg', 'wait'))
apk = Path(sys.argv[1])
lib = 'files/ziran/libraries/practice-'
track = 'files/inbe/audio/music/custom-01.wav'


def put(path, data):
    shell(f"run-as {pkg} sh -c 'mkdir -p {Path(path).parent} && cat > {path}'", data=data)


def values(name):
    # Read a stopped fixture's database, including outstanding WAL commits.
    with tempfile.TemporaryDirectory() as temp:
        db = Path(temp) / 'data.db'
        for suffix in ('', '-wal'):
            path = f'files/ziran/{name}/data.db{suffix}'
            if h['exists'](path):
                (Path(temp) / ('data.db' + suffix)).write_bytes(h['cat'](path))
        with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as connection:
            return dict(connection.execute('SELECT key,text FROM app_state'))


def recordings(kind):
    return [p for p in h['files'](lib + kind) if p.startswith(lib + kind + '/')]


def launch():
    h['start']('upgrade')
    state = wait(lambda: (h['read']().get('reminders') or {}).get('button'),
                 30, 'the migrated reminder did not appear')
    assert state['height'] > 0
    verify_reminder(h['read']()['reminders'], 412)


def stop():
    shell('am force-stop ' + pkg)


def uncommitted():
    assert 'legacy-audio-v1-local-launch-fixture' not in values('breeze')
    settings = values('practice')
    assert not any('practice_music_track_meditation' in k for k in settings)
    assert 'v:Keep me' in settings.values() and 'v:Cue B' in settings.values()
    assert not recordings('music')


def system_window(scenario):
    widget = scenario == 'widget'
    probe = 'xyz.waozi.inbe.windowcheck'
    path = 'build/window-check.apk'
    assert not shell('pm path ' + probe, check=False), 'instrumentation already installed'
    permissions = subprocess.check_output(['aapt', 'dump', 'permissions', path], text=True)
    assert 'package: ' + probe in permissions.splitlines() and 'android.permission.INTERNET' not in permissions
    assert b'Success' in adb('install', '-t', path)
    try:
        options = ['-e', 'case', scenario]
        if scenario == 'apps':
            put(h['base'] + 'backup-case', b'apps')
            put(h['base'] + 'guide', b'{"version":1,"step":3,"done":true}')
        if widget or scenario == 'yoga':
            put(h['base'] + 'backup-case', b'launch')
            put(h['base'] + 'guide', b'{"version":1,"step":3,"done":true}')
        if widget:
            shell('appwidget grantbind --package ' + pkg)
        result = subprocess.run(['adb', '-s', h['serial'], 'shell', 'am', 'instrument', '-w', *options,
                                 probe + '/.WindowCheck'], capture_output=True, text=True, timeout=210, check=True)
        print(result.stdout[:1000])
        if scenario == 'yoga':
            assert 'yoga=verified' in result.stdout
        elif scenario == 'apps':
            assert 'apps=reordered' in result.stdout
        elif scenario == 'denied':
            assert 'denied=reported' in result.stdout
        elif scenario == 'split':
            assert 'split=protected' in result.stdout
        elif widget:
            assert 'widget=started' in result.stdout
        else:
            assert 'reminder=delivered' in result.stdout and 'picture=protected' in result.stdout
        assert 'INSTRUMENTATION_CODE: -1' in result.stdout
    finally:
        if widget:
            shell('appwidget revokebind --package ' + pkg, check=False)
        assert b'Success' in adb('uninstall', probe)
        print('Removed test instrumentation')


def quick_tile():
    # The package was absent before this test, so this component cannot
    # belong to an existing tile. Leave every other tile in place.
    component = pkg + '/xyz.waozi.inbe.StartPracticeTile'
    h['start']('launch')
    wait(lambda: (h['read']().get('launch') or {}).get('home'), 25, 'no home card')
    assert not h['read']()['launch']['practice']
    try:
        shell('cmd statusbar add-tile ' + component)
        time.sleep(2)
        shell('cmd statusbar click-tile ' + component)
        practice = wait(lambda: (h['read']().get('launch') or {}).get('practice'), 20,
                        'tile did not start a practice')
        print('PASS Quick Settings tile', practice)
    finally:
        shell('cmd statusbar remove-tile ' + component)


def display_controls():
    def matches():
        state = h['read']().get('display') or {}
        if state.get('mode') != desired or min(state['width'], state['height']) <= 0:
            return False
        if desired in (1, 2) and (state['width'] > state['height']) != (desired == 2):
            return False
        return state

    for mode, desired in [('2', 2), ('saved', 2), ('1', 1), ('saved', 1), ('3', 3), ('0', 0)]:
        h['start']('display-' + mode)
        state = wait(matches, 25, f'orientation {mode} not applied')
        print('PASS', mode, state)


def launch_controls():
    # Only the disposable installation handles these intents. Exercise the
    # original shortcut component and the current widget/tile action directly.
    def state():
        return h['read']().get('launch') or {}
    def notification():
        shell(f'am start -W -n {h["activity"]} --es com.ziran.modules.OPEN breeze-reminder-0-meditation')
    def rules():
        return json.loads(h['cat']('files/ziran-alarms.json') or b'{}').get('daily', {})
    def invoke(identifier, cold=False, old=False):
        if cold:
            stop()
            shell(f"run-as {pkg} rm -f {h['base']}test-observation")
        component = 'xyz.waozi.inbe.MainActivity' if old else 'com.ziran.app.ZxActivity'
        kind = '--es' if old else '--es com.ziran.modules.OPEN breeze-launch --ei'
        answer = shell(f'am start -W -n {pkg}/{component} -a xyz.waozi.inbe.action.START_PRACTICE '
                       f'{kind} practice_id {identifier}')
        assert 'Error' not in answer, answer
        return wait(lambda: state().get('practice'), 30, 'practice not started')
    for mode, expected in [('launch', 0), ('change-icon', 1), ('launch', 1), ('change-icon', 0)]:
        h['start'](mode)
        wait(lambda: state().get('icon') == expected, 30, 'icon selection was lost')
        assert not state()['practice'], state()
        name = 'InkAndAirLauncher' if expected else 'SkyCradleLauncher'
        result = shell(f'cmd package resolve-activity --brief -a android.intent.action.MAIN '
                       f'-c android.intent.category.LAUNCHER {pkg}')
        assert name in result, result
    print('PASS both launcher icons across restarts')
    stop()
    settings = {'version': 1, 'rows': [dict(slot=0, practice=1, hour=8, enabled=True, lastDay=0)]}
    with tempfile.TemporaryDirectory() as temp:
        db = Path(temp) / 'state.db'
        path = 'files/ziran/breeze/data.db'
        for suffix in ('', '-wal'):
            if h['exists'](path + suffix):
                (Path(temp) / ('state.db' + suffix)).write_bytes(h['cat'](path + suffix))
        with sqlite3.connect(db) as conn:
            conn.execute('INSERT OR REPLACE INTO app_state VALUES(?,?,?,?,?)',
                         ('main', 'reminders-local-guest', 1, 0, json.dumps(settings)))
        conn.close()
        for suffix in ('-wal', '-shm'):
            shell(f'run-as {pkg} rm -f {path}{suffix}')
        put(path, db.read_bytes())
    h['start']('launch')
    wait(lambda: state().get('home'), 30, 'missing home card')
    wait(lambda: 'breeze-reminder-0' in rules(), 20, 'practice alarm was not scheduled')
    notification()
    wait(lambda: 'meditat' in state().get('practice', '').lower(), 20, 'notification ignored')
    print('PASS Android daily alarm persisted and reminder intent opened Meditation')
    h['start']('launch')
    wait(lambda: state().get('home'), 30, 'missing home card')
    meditation = invoke(1, old=True)
    assert 'meditat' in meditation.lower(), meditation
    invoke(0)
    time.sleep(2)
    assert state()['practice'] == meditation, state()
    print('PASS warm shortcut and no interruption during practice')
    active = invoke(0, cold=True, old=True)
    assert active != meditation, active
    notification()
    time.sleep(2)
    assert state()['practice'] == active, state()
    print('PASS cold pinned shortcut and reminder ignored during', active)
    stop()
    with tempfile.TemporaryDirectory() as temp:
        synthetic = Path(temp)
        runpy.run_path(str(Path(__file__).with_name('launch-state.py')))['seed'](synthetic)
        card = next((synthetic / 'practice').glob('account-*-home-cards-v1.json'))
        put('files/ziran/practice/' + card.name, card.read_bytes())
    home = invoke(-1, cold=True)
    assert state()['home'] == 'practice-start-taichi' and 'tai' in home.lower(), state()
    print('PASS widget/tile intent for saved home practice', home)
    h['local_clearing']()
    assert 'breeze-reminder-0' not in rules()
    print('PASS clearing removed the practice alarm')
    stop()


def launcher_controls():
    system_window('apps')
    h['start']('apps')

    def view():
        return h['read']().get('launcher', {})

    def tap(control):
        box = wait(lambda: view().get(control), 12, 'missing ' + control)
        h['tap']((box['x'] + box['width'] / 2) * 1.75,
                 (box['y'] + box['height'] / 2) * 1.75 + 45)

    wait(lambda: view().get('edit'))
    assert view()['pins'] == ['habits', 'lumi', 'practice'] and not view()['editing']
    for grid in (False, True):
        if grid:
            tap('layout')
            wait(lambda: view().get('grid'))
        tap('edit')
        wait(lambda: view().get('pin'))
        assert min(view()['pin']['width'], view()['pin']['height']) >= 48
        tap('pin')
        wait(lambda: 'lists' in view().get('pins', []))
        tap('pin')
        wait(lambda: view().get('pins') == ['habits', 'lumi', 'practice'])
        tap('done')
        wait(lambda: view().get('edit'))
    print('PASS swipe, hold to reorder, restart, pin and unpin in list and grid')


def exercise():
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        yesterday = date.fromisoformat(shell('date +%Y-%m-%d')) - timedelta(days=1)
        sample = seed(root, yesterday.isoformat())
        for file in sorted(root.rglob('*')):
            if file.is_file():
                put('files/' + str(file.relative_to(root)), file.read_bytes())
    put(track, b'not a supported recording')
    launch()
    wait(lambda: len(recordings('sounds')) == 1, 35, 'cue not imported')
    time.sleep(2)
    stop()
    uncommitted()
    print('PASS rejected unsupported track without changing selection')
    put(track, sample)
    # Deny a write in the fixture instead of filling the phone's storage.
    shell(f'run-as {pkg} mkdir -p {lib}music')
    shell(f'run-as {pkg} chmod 500 {lib}music')
    try:
        launch()
        time.sleep(3)
        stop()
        uncommitted()
    finally:
        shell(f'run-as {pkg} chmod 700 {lib}music')
    print('PASS unavailable destination keeps original files and allows retry')
    cue = Path(recordings('sounds')[0]).name
    assert cue.endswith('-1'), cue
    partial = lib + 'music/' + cue[:-1] + '4'
    put(partial, sample[:1])
    for attempt in range(2):
        launch()
        wait(lambda: h['cat'](partial) == sample, 35, 'partial track not replaced')
        time.sleep(2)
        stop()
        verify(values('breeze'), values('practice'))
        copies = recordings('music') + recordings('sounds')
        assert len(copies) == 2 and all(h['cat'](p) == sample for p in copies), copies
        assert h['cat'](track) == sample
        if attempt:
            assert copies == before
        before = copies
    print('PASS reminder, break history, occupied slot, audio retry and restart')
    h['start']('lists-check')
    wait(lambda: h['read']().get('listsChecked'), 30, 'Lists session failed')
    print('PASS timestamped Lists, keep deletion, explicit restore and account change')
    h['local_clearing']()
    assert not h['exists'](track) and not h['exists'](h['base'] + 'legacy-v1.settings.json')
    assert not recordings('music') and not recordings('sounds')
    assert 'breaks-local-launch-fixture' not in values('breeze')
    print('PASS cleared old and recovered data')


if __name__ == '__main__':
    assert adb('get-serialno').decode().strip() == h['serial']
    assert not shell('pm path ' + pkg, check=False), 'test package already installed'
    assert f"package: name='{pkg}'" in subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
    assert b'android.permission.INTERNET' not in subprocess.check_output(['aapt', 'dump', 'permissions', apk])
    assert b'Success' in adb('install', '-t', str(apk)), 'test install failed'
    try:
        installed = shell('pm path ' + pkg).removeprefix('package:')
        with apk.open('rb') as source:
            digest = hashlib.file_digest(source, 'sha256').hexdigest()
        assert shell('sha256sum ' + installed).split()[0] == digest, 'installed APK mismatch'
        print('Verified APK', digest, flush=True)
        shell('input keyevent KEYCODE_WAKEUP')
        if sys.argv[-1] in ('--system-window', '--widget', '--split', '--denied'):
            system_window(sys.argv[-1][2:])
        elif '--apps' in sys.argv:
            launcher_controls()
        elif '--tile' in sys.argv:
            quick_tile()
        elif '--display' in sys.argv:
            display_controls()
        elif '--yoga' in sys.argv:
            system_window('yoga')
        elif '--launch' in sys.argv:
            launch_controls()
        else:
            exercise()
    finally:
        stop()
        assert b'Success' in adb('uninstall', pkg), 'test uninstall failed'
        print('Removed test package')
