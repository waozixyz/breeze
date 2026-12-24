"""Run with the Moto lock and the offline APK from tests/build-backup-android.sh."""
from datetime import date, timedelta
from pathlib import Path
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
    home = invoke(-1, cold=True)
    print('PASS widget/tile intent', state()['home'], home)
    h['local_clearing']()
    assert 'breeze-reminder-0' not in rules()
    print('PASS clearing removed the practice alarm')
    stop()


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
        if '--launch' in sys.argv:
            launch_controls()
        else:
            exercise()
    finally:
        stop()
        assert b'Success' in adb('uninstall', pkg), 'test uninstall failed'
        print('Removed test package')
