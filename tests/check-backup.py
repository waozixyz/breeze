"""Linux round trip through the production shell, real GTK pickers and isolated profiles.

Build tests/backup-shell.test.tsx --target native -o build/backup-shell, then
python3 ../practice/figure/pack-models.py assets/figure build/assets/figure
../../ziran/ziran/tools/private-app python3 tests/check-backup.py build/backup-shell
Use --routines for mixed development archives and rejection checks only.
Use --apps to verify mouse reordering in list and grid layouts.
Use --heic with the packaged Linux photo loader to attach a synthetic photo and export it.
Use --legacy-audio for the upgrade and restart check.
Use --reminder-delivery to check the private desktop notification service.
Add --cross-device for the private Mesh node and Diary's photo-sync-device fixture.
"""
import hashlib
import io
import json
import os
from pathlib import Path
import select
import sqlite3
import struct
import subprocess
import sys
import tempfile
import time
from upgrade_fixture import silent_fixture
import zipfile
import zlib


binary = Path(sys.argv[1]).resolve()
base = Path(os.environ['XDG_DATA_HOME'])
assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0' and base.parent == Path.home().parent
assert os.environ['DISPLAY'] not in (':0', ':0.0')
work = Path(tempfile.mkdtemp(dir=base))


def picture():
    # The browser fixture crosses the 64 KiB storage block boundary.
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    width, height = (256, 128) if sys.argv[1] == '--fixture-photo' or '--device-fixture' in sys.argv else (1, 1)
    rows = (b'\0' + bytes([40, 150, 110]) * width) * height
    header = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', zlib.compress(rows, 0)) + chunk(b'IEND', b''))


def legacy():
    # Reuse the synthetic schema and rows in the legacy reader test.
    sql = Path(__file__).with_name('older-backup.test.ts').read_text().split('db.exec(`')[1].split('`')[0]
    db = sqlite3.connect(work / 'sample.db')
    db.executescript(sql)
    entry = 'Walk by the river'
    if sys.argv[1] != '--fixture':
        photo = picture()
        image = hashlib.sha256(photo).hexdigest()
        chunks = [(f'cell.diary.chunk.{image}.{i//1024}', photo[i:i+1024].hex())
                  for i in range(0, len(photo), 1024)]
        metadata = json.dumps(dict(hash=image, count=len(chunks), size=len(photo)))
        db.executemany("INSERT INTO settings VALUES('local-a',?,?,1600000000)",
                       chunks + [('cell.diary.file.20200913-1.png', metadata)])
        entry += ' ![river](diary:20200913-1.png)'
    text = json.dumps(dict(version=1, date='2020-09-13', text=entry, photos=[])).encode()
    digest = hashlib.sha256(text).hexdigest()
    db.executemany("INSERT INTO settings VALUES('local-a',?,?,1600000000)", [
        ('cell.diary.chunk.' + digest + '.0', text.hex()),
        ('cell.diary.file.2020-09-13.json', json.dumps(dict(hash=digest, count=1, size=len(text))))])
    db.commit()
    db.close()
    with zipfile.ZipFile(work / 'inbe-old.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(work / 'sample.db', 'inbe-data/inbe.db')


def xdo(*args):
    return subprocess.run(['xdotool', *map(str, args)], stdout=subprocess.PIPE, text=True).stdout.strip()


def window(name, process):
    until = time.monotonic() + 12
    while time.monotonic() < until and process.poll() is None:
        found = xdo('search', '--onlyvisible', '--name', '^' + name + '$')
        if found:
            return found.splitlines()[-1]
        time.sleep(.1)
    raise AssertionError((name, xdo('search', '--onlyvisible', '--name', '.', 'getwindowname', '%@')))


def choose(name, path, process):
    dialog = window(name, process)
    large = '--large-habits' in sys.argv or '--large-diary' in sys.argv
    time.sleep(2 if large else .3)
    xdo('windowfocus', '--sync', dialog)
    if name == 'Import data':
        # Ctrl+L toggles an already visible location entry on repeat imports.
        # Typing '/' opens the entry or starts a path in the focused field.
        xdo('key', 'slash')
        time.sleep(.35 if large else .1)
    xdo('key', 'ctrl+a')
    xdo('type', '--delay', 8 if large else 2, path)
    time.sleep(.3)
    xdo('key', 'Return')
    # A stuck picker is independent of archive size and transfer time.
    until = time.monotonic() + 10
    while dialog in xdo('search', '--onlyvisible', '--name', '^' + name + '$').splitlines():
        if time.monotonic() >= until:
            raise AssertionError((name, 'picker did not close', path.name))
        time.sleep(.1)


def run(profile, mode, name='', omit=False, expect='', kill=False, only='', uploaded=None):
    print(profile, mode, name, flush=True)
    data = work / profile
    store = data / 'ziran/breeze'
    store.mkdir(parents=True, exist_ok=True)
    (store / 'backup-case').write_text(mode)
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    env = dict(os.environ, XDG_DATA_HOME=str(data), ZX_NAMESPACE_ROOT=str(data / 'files'),
               ZIRAN_ASSETS_BESIDE_EXECUTABLE='1', LC_ALL='C.UTF-8')
    (data / 'files').mkdir(exist_ok=True)
    p = subprocess.Popen(['stdbuf', '-oL', binary], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    pending, state = b'', {}

    percentages = set()

    def wait(predicate):
        nonlocal pending, state
        until = time.monotonic() + (180 if '--large-habits' in sys.argv or '--large-diary' in sys.argv else 20)
        while time.monotonic() < until:
            if predicate(state):
                return
            if b'\n' not in pending:
                if not select.select([p.stdout], [], [], .2)[0]:
                    continue
                chunk = os.read(p.stdout.fileno(), 16384)
                if not chunk:
                    break
                pending += chunk
            while b'\n' in pending:
                line, pending = pending.split(b'\n', 1)
                if line.startswith(b'BACKUP '):
                    state = json.loads(line[7:])
                    if state.get('progress', '').endswith('%'):
                        percentages.add(state['progress'])
                    if mode in ('import', 'export'):
                        assert not state.get('clear'), 'clearing offered during transfer'
                    if predicate(state):
                        return
                elif line:
                    print(line[:240].decode(errors='replace'), flush=True)
        raise AssertionError((state, p.poll()))

    def click(key):
        box = state[key]
        xdo('windowfocus', win, 'mousemove', '--window', win, round(box['x'] + box['width']/2),
            round(box['y'] + box['height']/2), 'click', 1)

    try:
        win = window('Isolated Breeze backup', p)
        if mode == 'apps':
            def center(key):
                box = state['launcher'][key]
                return round(box['x'] + box['width']/2), round(box['y'] + box['height']/2)

            def reorder(expected):
                for dimension in ('width', 'height'):
                    assert state['launcher']['more'][dimension] == state['launcher']['habits'][dimension]
                start, end = center('lumi'), center('habits')
                xdo('windowfocus', win, 'mousemove', '--window', win, *start, 'mousedown', 1)
                try:
                    xdo('mousemove', '--window', win, *end)
                    time.sleep(.35)  # allow edit mode to appear if the regression returns
                finally:
                    xdo('mouseup', 1)
                wait(lambda s: s['launcher']['pins'] == expected)
                assert not state['launcher']['editing'] and state['launcher'].get('layout')

            wait(lambda s: (s.get('launcher') or {}).get('habits'))
            reorder(['habits', 'lumi', 'practice'])
            xdo('mousemove', '--window', win, *center('layout'), 'click', 1)
            wait(lambda s: s['launcher']['grid'] and
                 s['launcher']['lumi']['x'] > s['launcher']['habits']['x'])
            reorder(['lumi', 'habits', 'practice'])
            xdo('mousemove', '--window', win, *center('edit'), 'click', 1)
            wait(lambda s: s['launcher'].get('pin'))
            xdo('mousemove', '--window', win, *center('pin'), 'click', 1)
            wait(lambda s: 'lists' in s['launcher']['pins'])
            xdo('mousemove', '--window', win, *center('done'), 'click', 1)
            wait(lambda s: s['launcher'].get('edit'))
            xdo('mousemove', '--window', win, *center('more'), 'click', 1)
            wait(lambda s: s['launcher']['page'] == 'more')
            return state
        if mode == 'picture':
            wait(lambda s: (s.get('addPhoto') or {}).get('width', 0) > 0)
            time.sleep(.6)
            click('addPhoto')
            dialog = window('Attach photo', p)
            time.sleep(1)
            xdo('windowfocus', '--sync', dialog, 'key', 'ctrl+l')
            time.sleep(.6)
            xdo('key', 'ctrl+a')
            xdo('type', '--delay', 15, str((work / name).parent) + '/')
            time.sleep(.7)
            xdo('key', 'Return')
            time.sleep(1.5)
            # GTK can already accept the only photo when completing the path.
            if xdo('search', '--onlyvisible', '--name', '^Attach photo$'):
                xdo('key', 'ctrl+a')
                time.sleep(.4)
                xdo('key', 'Return')
            for _ in range(125):
                if len(list(data.rglob('*.jpg'))) >= 2:
                    time.sleep(1.5)
                    return state
                time.sleep(.1)
            raise AssertionError('no photo and preview in the isolated journal')
        if mode == 'diary':
            # Capture only this fixture's private X window. The thumbnail is
            # salmon and its original is green, so a full-size decode cannot pass.
            until = time.monotonic() + 15
            while time.monotonic() < until:
                pixels = subprocess.check_output(['import', '-window', win, '-depth', '8', 'rgb:-'])
                if pixels.count(bytes([255, 150, 110])) > 500:
                    print('PASS restored thumbnail rendered offline after restart')
                    return state
                time.sleep(.3)
            raise AssertionError(('missing thumbnail', pixels.count(bytes([0, 150, 110]))))
        if mode == 'join':
            wait(lambda s: s.get('joined'))
            time.sleep(3)
            return state
        if mode == 'retained':
            wait(lambda s: s.get('retained') == 'same')
            return state
        if mode == 'clear':
            wait(lambda s: (s.get('clear') or {}).get('width', 0) > 0)
            time.sleep(.25)
            click('clear')
            wait(lambda s: not s.get('clear') and s.get('saved'))
            return state
        if mode in ('import', 'switch'):
            wait(lambda s: s.get('phase') == 'picking')
            choose('Import data', work / name, p)
        if expect:
            wait(lambda s: s.get('notice') == expect or
                 (expect == 'backup_invalid' and s.get('phase') == 'import'))
            assert state.get('notice') == expect, (name, state['phase'], state.get('notice'))
            return state
        wait(lambda s: s.get('phase') == mode and (s.get('confirm') or {}).get('width', 0) > 0)
        assert state['overlapChecked'], 'overlapping actions were not exercised'
        time.sleep(.25)
        if omit:
            click('habits')
            wait(lambda s: not s['checked'])
        if only:
            for app in apps:
                if app != only:
                    click(app)
        if '--large-habits' in sys.argv:
            assert len(percentages) > 1, percentages
            percentages.clear()
        click('confirm')
        if kill:
            wait(lambda s: s.get('progress', '').startswith('1 /'))
            p.kill()
            return state
        if mode == 'export':
            wait(lambda s: s.get('phase') == 'saving')
            choose('Export data', work / name, p)
        wait(lambda s: bool(s.get('notice')))
        assert state['notice'] == ('backup_saved' if mode == 'export' else 'backup_imported'), state
        if '--large-habits' in sys.argv:
            assert len(percentages) > 1, percentages
        print('  ', state['preview'], state['amount'], flush=True)
        if mode == 'import' and name in ('inbe-old.zip', 'wide.zip'):
            # Allow the two-second achievement poll to record new Habits and Diary awards.
            time.sleep(3)
        if uploaded:
            wait(lambda _: uploaded())
        return state
    finally:
        if p.poll() is None:
            p.terminate()
        try:
            p.wait(timeout=4)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()


def records(name):
    with zipfile.ZipFile(work / name) as z:
        assert z.testzip() is None
        return {key: z.read(key) for key in z.namelist() if key != 'manifest.json'}


def check_routines(original, apps):
    with zipfile.ZipFile(work / 'all.zip') as source:
        manifest = json.loads(source.read('manifest.json'))
    routine = 'routines/routines.json'
    draft = dict(id='', name='', cue='', mask=127, minute=-1, reminder=False, status='active',
                 steps=[], revision='', effective=0, clock=0)
    step = dict(id='step', label='Stretch', kind='local', record='', owner='', node='')
    revision = dict(draft, id='morning', name='Morning', revision='first', clock=1,
                    effective=20200913, steps=[step])
    state = dict(version=1, clock=1, revisions=[revision], runs=[], actions=[], dismissed=[], draft=draft,
                 focused='', view='today', selected='', date=0)
    payload = json.dumps(dict(format='routines', version=1, state=state))
    mixed = {**original, routine: payload}
    counts = dict(manifest['apps'], routines=1)

    def write(name, chosen, files):
        with zipfile.ZipFile(work / name, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('manifest.json', json.dumps(dict(manifest, apps=chosen)))
            for path, data in files.items():
                z.writestr(path, data)

    write('development.zip', counts, mixed)
    restored = run('development', 'import', 'development.zip')
    assert all(restored['preview'][app] == 1 for app in apps), restored
    assert run('development', 'import', 'development.zip')['amount'] == 0
    run('development', 'export', 'development-again.zip')
    assert records('development-again.zip') == original
    with zipfile.ZipFile(work / 'development-again.zip') as z:
        assert json.loads(z.read('manifest.json'))['apps'] == manifest['apps']

    for case, chosen, files in [
        ('extra-file', counts, {**mixed, 'routines/unrelated.json': '{}'}),
        ('missing-file', counts, original),
        ('broken-json', counts, {**mixed, routine: '{'}),
        ('wrong-format', counts, {**mixed, routine: original['lists/lists.json']}),
        ('bad-state', counts, {**mixed, routine: json.dumps(dict(format='routines', version=1, state={}))}),
        ('broken-lists', counts, {**mixed, 'lists/lists.json': '{'}),
        ('negative-count', dict(counts, routines=-1), mixed),
        ('only-routines', {'routines': 1}, {routine: payload}),
        ('undeclared', manifest['apps'], mixed),
        ('unknown-app', dict(counts, unrelated=0), {**mixed, 'unrelated/data.json': '{}'}),
    ]:
        write(case + '.zip', chosen, files)
        run('rejected', 'import', case + '.zip', expect='backup_invalid')
    empty = run('rejected', 'export', 'rejected.zip')['preview']
    assert all(empty[app] == 0 for app in apps), empty
    print('PASS mixed Routines backup, repeat import and rejection checks', flush=True)


def check_legacy_audio():
    import runpy
    from datetime import date, timedelta
    from upgrade_fixture import seed, verify, verify_reminder
    launch = runpy.run_path(str(Path(__file__).with_name('launch-state.py')))
    data = work / 'audio-upgrade'
    store = data / 'ziran'
    source = data / 'inbe'
    sample = seed(data, (date.today() - timedelta(days=1)).isoformat())
    env = dict(os.environ, XDG_DATA_HOME=str(data), ZX_NAMESPACE_ROOT=str(data / 'files'))
    def values(name):
        db = store / name / 'data.db'
        if not db.exists():
            return {}
        with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as connection:
            return dict(connection.execute('SELECT key,text FROM app_state'))
    files = store / 'libraries'
    def snapshot():
        return {f.relative_to(files): (f.stat().st_mtime_ns, f.read_bytes())
                for f in files.glob('practice-*/*') if f.is_file()}
    receipt = 'legacy-audio-v1-local-launch-fixture'
    # Reject the first recording without publishing its old slot. Retrying
    # with a readable file must restore the choice and leave the cue intact.
    track = source / 'audio/music/custom-01.wav'
    track.write_bytes(b'not a supported recording')
    app = subprocess.Popen([str(binary)], env=env)
    try:
        for _ in range(150):
            time.sleep(.1)
            assert app.poll() is None
            if 'v:Cue B' in values('practice').values():
                break
        else:
            raise AssertionError('the supported cue was not imported')
        dialog = window('Isolated Breeze backup', app)
        xdo('windowsize', '--sync', dialog, 360, 740)
        observation = store / 'breeze/test-observation'
        for _ in range(50):
            time.sleep(.1)
            state = json.loads(observation.read_text())['reminders']
            if state.get('button') and state['button']['x'] < 180:
                break
        verify_reminder(state, 360)
        assert receipt not in values('breeze')
        assert not any('practice_music_track_meditation' in k for k in values('practice'))
        assert len(snapshot()) == 1, list(snapshot())
        app.kill()
        app.wait(timeout=5)
    finally:
        launch['stop'](app)
    track.write_bytes(sample)
    target = files / 'practice-music'
    target.mkdir(exist_ok=True)
    target.chmod(0o500)
    app = subprocess.Popen([str(binary)], env=env)
    try:
        window('Isolated Breeze backup', app)
        time.sleep(2)
        assert app.poll() is None
        assert receipt not in values('breeze') and len(snapshot()) == 1
        assert not any('practice_music_track_meditation' in k for k in values('practice'))
    finally:
        launch['stop'](app)
        target.chmod(0o700)
    # A killed copy has no title or completion receipt. Retry must replace it.
    cue = next(iter(snapshot())).name
    assert cue.endswith('-1'), cue
    (target / (cue[:-1] + '4')).write_bytes(sample[:1])
    for attempt in range(2):
        app = subprocess.Popen([str(binary)], env=env)
        try:
            for _ in range(150):
                time.sleep(.1)
                assert app.poll() is None, 'upgrade exited early'
                if values('breeze').get(receipt) == 'done' and 'breaks-local-launch-fixture' in values('breeze'):
                    break
            else:
                raise AssertionError(('no completion receipt', list(snapshot())))
            if attempt:
                time.sleep(2)
                assert snapshot() == before, 'restart rewrote the imported files'
            else:
                before = snapshot()
                assert len(before) == 2 and all(v[1] == sample for v in before.values()), list(before)
            verify(values('breeze'), values('practice'))
        finally:
            launch['stop'](app)
    for kind in ('music', 'sounds'):
        assert (source / 'audio' / kind / 'custom-01.wav').read_bytes() == sample
    print('PASS unsupported recording, write denial, retry, occupied slot, cue, break history, 360 px reminder and restart')


def check_delivery():
    # Put only this private process twelve seconds before the next 08:00 alarm.
    # The system clock, desktop bus and user notification preferences stay untouched.
    from datetime import date, timedelta
    from upgrade_fixture import seed
    import runpy
    stop = runpy.run_path(str(Path(__file__).with_name('launch-state.py')))['stop']
    data = work / 'alarm'
    seed(data, (date.today() - timedelta(days=1)).isoformat())
    folder = data / 'ziran/breeze'
    settings = folder / 'legacy-v1.settings.json'
    content = json.loads(settings.read_text())
    content['settings']['reminder_0_enabled'] = '1'
    settings.write_text(json.dumps(content))
    match = "type='method_call',interface='org.freedesktop.Notifications',member='Notify'"
    with (data / 'notifications').open('w+') as log:
        monitor = subprocess.Popen(['dbus-monitor', '--session', match], stdout=log)
        try:
            offset = int(time.time()) % 86400 - (8 * 3600 - 12)
            hours, rest = divmod(abs(offset), 3600)
            zone = f"TST{'-' if offset < 0 else '+'}{hours:02}:{rest//60:02}:{rest%60:02}"
            env = dict(os.environ, XDG_DATA_HOME=str(data), ZX_NAMESPACE_ROOT=str(data / 'files'),
                       TZ=zone, LC_ALL='C.UTF-8')
            app = subprocess.Popen([str(binary)], env=env)
            try:
                for _ in range(80):
                    time.sleep(.25)
                    assert app.poll() is None and monitor.poll() is None
                    text = (data / 'notifications').read_text()
                    if 'Meditation' in text:
                        break
                assert text.count('member=Notify') == 1 and 'Meditation' in text, (text[-500:],
                    json.loads((folder / 'test-observation').read_text())['reminders'])
                print('PASS desktop notification delivered for the restored meditation reminder')
            finally:
                stop(app)
        finally:
            stop(monitor)


def check_cues():
    sample = silent_fixture()
    cue = dict(slot=1, title='Silent.wav', file='sounds/1', size=len(sample),
               cues=['breath_in', 'bell'])
    with zipfile.ZipFile(work / 'practice.zip') as source, zipfile.ZipFile(work / 'cue.zip', 'w') as target:
        for name in source.namelist():
            target.writestr(name, source.read(name))
        target.writestr('practice/sounds.json', json.dumps(dict(version=1, sounds=[cue])))
        target.writestr('practice/sounds/1', sample)
    info = run('cues', 'import', 'cue.zip')['preview']
    assert (info['tracks'], info['trackBytes']) == (1, len(sample)), info
    assert run('cues', 'import', 'cue.zip')['amount'] == 0
    run('cues', 'export', 'restored-cue.zip', only='practice')
    restored = records('restored-cue.zip')
    assert restored['practice/sounds/1'] == sample
    assert json.loads(restored['practice/sounds.json'])['sounds'] == [cue]


def cross_device():
    import importlib.util
    import socket
    assert {name for _, name in socket.if_nameindex()} == {'lo'}
    script = Path(__file__).resolve().parents[2] / 'diary/tools/check-day-merge.py'
    spec = importlib.util.spec_from_file_location('fixture', script)
    fixture = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fixture)
    account = fixture.Account(work, 19467)
    try:
        with sqlite3.connect(work / 'mesh.db') as db:
            def live():
                return dict(db.execute('SELECT collection, count(*) FROM server_encrypted_records '
                                       'WHERE deleted_at=0 GROUP BY collection'))

            def uploaded():
                counts = live()
                return all(counts.get('private.inbe.v1.' + name) for name in
                           ['sessions', 'habits', 'habit-days', 'elist-lists', 'elist-items', 'cells'])

            run('a', 'join')
            try:
                run('a', 'import', 'inbe-old.zip', uploaded=uploaded)
            finally:
                print('Uploaded collections', live(), flush=True)
            run('a', 'export', 'source.zip')
            (account.folder('b') / 'control.json').write_text(json.dumps(dict(origin=account.origin)))
            run('b', 'join')
            expected = records('source.zip')
            # A second device can see the Diary record before its original photo.
            for attempt in range(6):
                name = f'restored-{attempt}.zip'
                exported = run('b', 'export', name)
                restored = records(name)
                if not exported['missing'] and exported['preview']['photos'] == 1:
                    break
            # Practice syncs sessions and awards. Preferences travel in the ZIP.
            settings = 'practice/settings.json'
            assert json.loads(expected[settings])['settings']['whm_rounds'] == '4'
            assert json.loads(restored[settings])['settings'] == {}
            assert set(restored) == set(expected)
            for path, value in expected.items():
                if path != settings:
                    assert restored[path] == value, path
            run('b', 'import', 'source.zip')
            run('b', 'export', 'complete.zip')
            assert records('complete.zip') == expected
            key = work / 'b/ziran/entity/account.key'
            # Sign-out moves the key into Entity's inactive account list. Open
            # it through the store so the test also covers device-sealed keys.
            assert key.is_file()
            before = live()
            run('b', 'clear')
            assert not key.exists()
            # The test fixture is a diary-* folder and is cleared too. Supply
            # the expected key again, outside Entity's store, for comparison.
            for file in ['control.json', 'fixture-keys.json']:
                (account.folder('b') / file).write_bytes((account.folder('a') / file).read_bytes())
            run('b', 'retained')
            assert live() == before
            print('PASS cross-device import and local clear')
    finally:
        account.close()


if '--apps' in sys.argv:
    run('launcher', 'apps')
    print('PASS list and grid drags stay in Apps, explicit editing pins Lists and More opens as a tile')
    sys.exit(0)

if '--heic' in sys.argv:
    from PIL import Image
    (work / 'camera').mkdir()
    sample = work / 'camera/photo.heic'
    subprocess.run(['magick', '-limit', 'thread', '2', '-size', '800x600', 'xc:blue',
                    '-fill', 'red', '-draw', 'rectangle 0,0 199,149', '-depth', '12', sample], check=True,
                   env={k: v for k, v in os.environ.items() if k != 'LIBHEIF_PLUGIN_PATH'})
    original = sample.read_bytes()
    run('heic', 'picture', sample.relative_to(work))
    state = run('heic', 'export', 'photo.zip')
    assert state['preview']['photos'] == 1 and sample.read_bytes() == original
    subprocess.run([sys.executable, Path(__file__).with_name('backup-browser-archive.py'),
                    work / 'photo.zip', 'picked'], check=True)
    exported = records('photo.zip')
    photos = [data for name, data in exported.items() if name.startswith('diary/photos/')]
    assert len(photos) == 2, exported.keys()
    sizes = []
    for data in photos:
        with Image.open(io.BytesIO(data)) as image:
            assert image.format == 'JPEG' and not image.getexif()
            assert image.getpixel((20, 20))[0] > 200 and image.getpixel((300, 200))[2] > 200
            sizes.append(image.size)
    assert sorted(sizes) == [(512, 384), (800, 600)], sizes
    print('PASS HEIC selected, saved, reopened and exported with its preview')
    sys.exit(0)
if '--offline-thumbnail' in sys.argv:
    from datetime import date
    from large_diary import fixture
    fixture(work / 'offline.zip', count=1, first=date.today())
    assert run('offline', 'import', 'offline.zip')['amount'] == 2
    run('offline', 'diary')
    sys.exit(0)
if '--large-diary' in sys.argv:
    from large_diary import fixture
    size = fixture(work / 'pictures.zip')
    for expected in (400, 0):
        started = time.monotonic()
        result = run('pictures', 'import', 'pictures.zip')
        assert result['amount'] == expected and result['preview']['diary'] == 200, result
        assert result['preview']['photos'] == 200 and result['preview']['photoBytes'] == size
        print('PASS Diary import', expected, 'in', round(time.monotonic() - started, 2), 'seconds')
    run('pictures', 'export', 'pictures-again.zip')
    with zipfile.ZipFile(work / 'pictures.zip') as source:
        originals = {n for n in source.namelist() if n.startswith('diary/photos/')}
    with zipfile.ZipFile(work / 'pictures-again.zip') as exported:
        days = json.loads(exported.read('diary/diary.json'))['days']
        assert json.loads(exported.read('manifest.json'))['apps']['diary'] == len(days) == 200
        names = [n for n in exported.namelist() if n.startswith('diary/photos/')]
        assert len(names) == 400 and set(names) == originals
        for path in names:
            assert hashlib.sha256(exported.read(path)).hexdigest() == Path(path).stem, path
    print('PASS all 200 originals and 200 thumbnails match')
    sys.exit(0)
if '--large-habits' in sys.argv:
    from large_habits import fixture
    fixture(work / 'large.zip')
    for expected in (43860, 0):
        started = time.monotonic()
        result = run('large', 'import', 'large.zip')
        assert result['amount'] == expected and result['preview']['habits'] == 60, result
        print('PASS large Habits import', expected, 'in', round(time.monotonic() - started, 2), 'seconds')
    sys.exit(0)
if '--reminder-delivery' in sys.argv:
    check_delivery()
    sys.exit(0)
if '--legacy-audio' in sys.argv:
    check_legacy_audio()
    sys.exit(0)
legacy()
if '--device-fixture' in sys.argv:
    import runpy
    phone = runpy.run_path(str(Path(__file__).with_name('check-backup-android.py')))
    apps = phone['apps']
    run('fixture', 'import', 'inbe-old.zip')
    run('fixture', 'export', 'seed.zip')
    phone['craft_wide'](work / 'seed.zip', work / 'wide.zip')
    run('fixture', 'import', 'wide.zip')
    run('fixture', 'export', 'all.zip')
    for app in apps:
        run('fixture', 'export', app + '.zip', only=app)
    for file in [*apps, 'wide', 'all']:
        (work / (file + '.zip')).rename(base / (file + '.zip'))
    sys.exit(0)
if '--cross-device' in sys.argv:
    cross_device()
    sys.exit(0)
if sys.argv[1] in ('--fixture', '--fixture-photo'):
    print(work / 'inbe-old.zip')
    sys.exit(0)
apps = ['diary', 'practice', 'habits', 'lists']
if '--routines' in sys.argv:
    run('first', 'import', 'inbe-old.zip')
    run('first', 'export', 'all.zip')
    check_routines(records('all.zip'), apps)
    sys.exit(0)
# Entity recognizes this synthetic locked selection without unsealing it.
locked = work / 'locked' / 'ziran'
key = locked / 'entity/account.key'
key.parent.mkdir(parents=True)
sealed = 'entity-account-locked-v1\npublic_id=' + 'a' * 64 + '\nsealed=synthetic\n'
key.write_text(sealed)
record = locked / 'diary/keep-me'
record.parent.mkdir()
record.write_text('synthetic diary entry')
run('locked', 'clear')
assert key.read_text() == sealed and record.read_text() == 'synthetic diary entry'
print('PIN-locked account and local diary retained', flush=True)
if '--locked-only' in sys.argv:
    sys.exit(0)
old = run('first', 'import', 'inbe-old.zip')
assert all(old['preview'][key] == 1 for key in apps), old
run('first', 'export', 'all.zip')
one = records('all.zip')
assert old['preview']['photoBytes'] == len(picture())
assert one['diary/photos/' + hashlib.sha256(picture()).hexdigest() + '.png'] == picture()
assert b'Walk by the river' in one['diary/2020-09-13.md'] and b'42' in one['practice/sessions.csv']
assert all(b'secret' not in text and b'local-a' not in text for text in one.values())
run('second', 'import', 'all.zip')
assert run('second', 'import', 'all.zip')['amount'] == 0
run('second', 'export', 'again.zip')
two = records('again.zip')
for key in one:
    if one[key] != two.get(key):
        print(key, one[key][:500], two.get(key, b"")[:500])
assert one == two, [key for key in one if one[key] != two.get(key)]
check_routines(one, apps)
for app in apps:
    run('first', 'export', app + '.zip', only=app)
    expected = {k: v for k, v in one.items() if k.startswith(app + '/')}
    assert records(app + '.zip') == expected
    preview = run(app, 'import', app + '.zip')['preview']
    assert all(preview[k] == (1 if k == app else -1) for k in apps)
    run(app, 'export', 'again-' + app + '.zip', only=app)
    assert records('again-' + app + '.zip') == expected
check_cues()
run('first', 'export', 'partial.zip', omit=True)
assert not any(k.startswith('habits/') for k in records('partial.zip'))
run('partial', 'import', 'all.zip', omit=True)
assert run('partial', 'export', 'subset.zip')['preview']['habits'] == 0
for failure in ['foreign', 'broken', 'unsafe', 'newer', 'huge', 'wrong-photo', 'truncated']:
    with zipfile.ZipFile(work / 'bad.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        if failure != 'foreign':
            z.writestr('manifest.json', json.dumps(dict(format='breeze-export', version=2 if failure == 'newer' else 1, apps=dict.fromkeys(apps, 1), missing=0)))
            for key, text in one.items():
                if failure == 'wrong-photo' and key.startswith('diary/photos/'):
                    text = text[:-1] + bytes([text[-1] ^ 1])
                if failure == 'broken' and key == 'lists/lists.json':
                    text = b'{'
                z.writestr(key, text)
        if failure == 'unsafe':
            z.writestr('../escape', 'no')
        if failure == 'huge':
            z.writestr('lists/large.txt', b'0' * (16 * 1024 * 1024))
    if failure == 'truncated':
        with (work / 'bad.zip').open('r+b') as damaged:
            damaged.truncate(100)
    run('bad', 'import', 'bad.zip', expect='backup_newer' if failure == 'newer' else 'backup_invalid')
empty = run('bad', 'export', 'empty.zip')['preview']
assert all(empty[k] == 0 for k in apps)
run('switch', 'switch', 'all.zip', expect='backup_account')
run('interrupted', 'import', 'all.zip', kill=True)
run('interrupted', 'recovery', expect='backup_interrupted')
run('interrupted', 'import', 'all.zip')
run('interrupted', 'export', 'resumed.zip')
assert records('resumed.zip') == one
print('PASS Breeze backup shell')
