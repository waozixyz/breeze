"""Linux round trip through the production shell, real GTK pickers and isolated profiles.

Build tests/backup-shell.test.tsx --target native -o build/backup-shell, then
../../ziran/tools/private-app python3 tests/check-backup.py build/backup-shell
Use --legacy-audio for the upgrade and restart check.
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
import wave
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
    time.sleep(.3)
    xdo('windowfocus', '--sync', dialog)
    if name == 'Import data':
        xdo('key', 'ctrl+l')
    xdo('key', 'ctrl+a')
    xdo('type', '--delay', 2, path)
    time.sleep(.3)
    xdo('key', 'Return')


def run(profile, mode, name='', omit=False, expect='', kill=False, only='', uploaded=None):
    print(profile, mode, name, flush=True)
    data = work / profile
    store = data / 'ziran/breeze'
    store.mkdir(parents=True, exist_ok=True)
    (store / 'backup-case').write_text(mode)
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    env = dict(os.environ, XDG_DATA_HOME=str(data), ZX_NAMESPACE_ROOT=str(data / 'files'), LC_ALL='C.UTF-8')
    (data / 'files').mkdir(exist_ok=True)
    p = subprocess.Popen(['stdbuf', '-oL', binary], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    pending, state = b'', {}

    def wait(predicate):
        nonlocal pending, state
        until = time.monotonic() + 20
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
            wait(lambda s: s.get('notice') == expect)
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


def silent_fixture():
    # Silent PCM, matching the Practice backup test. No personal media.
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as pcm:
        pcm.setparams((1, 2, 8000, 0, 'NONE', 'NONE'))
        pcm.writeframes(bytes(1600))
    return audio.getvalue()


def check_legacy_audio():
    # Start from an upgrade on which the older history import already finished.
    import runpy
    launch = runpy.run_path(str(Path(__file__).with_name('launch-state.py')))
    data = work / 'audio-upgrade'
    store = data / 'ziran'
    launch['seed'](store, True)
    # A newer local recording occupies the slot used by the 2.1.62 library.
    scope = 'practice.scope:' + launch['encoded'](['', '', 'launch-fixture'])
    with sqlite3.connect(store / 'practice/data.db') as db:
        db.execute('CREATE TABLE app_state(instance TEXT NOT NULL,key TEXT NOT NULL,'
                   'kind INTEGER NOT NULL,value INTEGER NOT NULL,text TEXT,'
                   'PRIMARY KEY(instance,key)) WITHOUT ROWID')
        db.execute('INSERT INTO app_state VALUES(?,?,?,?,?)',
                   ('main', launch['encoded']([scope, 'local_track_3']), 1, 0, 'v:Keep me'))
    history = store / 'breeze/legacy-android-v1.history.json'
    old = json.loads(history.read_text())
    old['settings'].update(audio_cue_bell='1', practice_music_track_meditation='3')
    history.write_text(json.dumps(old))
    old.update(breaks=[], settings=dict(audio_custom_music_count='1',
               audio_custom_music_0_title='Track A', audio_custom_sound_count='1',
               audio_custom_sound_0_title='Cue B'))
    (store / 'breeze/legacy-v1.settings.json').write_text(json.dumps(old))
    source = data / 'inbe'
    source.mkdir()
    (source / 'inbe.db').touch()
    sample = silent_fixture()
    for kind in ('music', 'sounds'):
        folder = source / 'audio' / kind
        folder.mkdir(parents=True)
        (folder / 'custom-01.wav').write_bytes(sample)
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
    for attempt in range(2):
        app = subprocess.Popen([str(binary)], env=env)
        try:
            for _ in range(150):
                time.sleep(.1)
                assert app.poll() is None, 'upgrade exited early'
                if values('breeze').get(receipt) == 'done':
                    break
            else:
                raise AssertionError(('no completion receipt', list(snapshot())))
            if attempt:
                time.sleep(2)
                assert snapshot() == before, 'restart rewrote the imported files'
            else:
                before = snapshot()
                assert len(before) == 2 and all(v[1] == sample for v in before.values()), list(before)
                settings = {json.loads(k)[1]: v for k, v in values('practice').items() if k.startswith('[')}
                assert settings.get('local_track_3') == 'v:Keep me', settings
                assert settings.get('local_track_4') == 'v:Track A', settings
                assert settings.get('practice_music_track_meditation') == 'v:4', settings
                assert settings.get('local_sound_1') == 'v:Cue B', settings
                assert settings.get('local_cue_bell') == 'v:1', settings
        finally:
            launch['stop'](app)
    for kind in ('music', 'sounds'):
        assert (source / 'audio' / kind / 'custom-01.wav').read_bytes() == sample
    print('PASS legacy audio in the real shell, original files and restart')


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
apps = ['diary', 'practice', 'habits', 'lists']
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
