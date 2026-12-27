"""Drive only a disposable debug app and uniquely named synthetic ZIPs on the USB Moto.

Build tests/build-backup-android.sh with ZIRAN_ANDROID_APK=$PWD/build/background-check.apk.
Run with nice -n 15 flock -w 600 ~/.cache/harmony/moto.lock python3 -Bu tests/check-backup-android.py.
Use --from-linux build/backup-shell for cross-platform imports.
Use --large-diary APK for 200 original photos and thumbnails.
Use --large-habits APK to check interruption and recovery with 43,800 daily rows.

Checks the system save and open dialogs, exports of all four
apps and each alone with photos and music, imports into fresh profiles, repeat
imports, record and file-hash comparisons, the old 2.1.62 ZIP, cancellation,
invalid input, the in-app account-switch guard and a killed import with
recovery. Synthetic data only; never touches owner files, accounts or settings.
"""
import hashlib
import json
import os
import re
import secrets
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import zipfile
import zlib
from datetime import date, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET

serial = 'ZE2223BQZT'
pkg = 'xyz.waozi.inbe.backupcheck'
activity = pkg + '/com.ziran.app.ZxActivity'
pickers = ['com.android.documentsui', 'com.google.android.documentsui']
base = 'files/ziran/breeze/'
folder = '/sdcard/Download'
apk = os.environ.get('ZIRAN_ANDROID_APK', 'build/background-check.apk')
prefix = 'BreezeQA' + secrets.token_hex(5)
own = re.compile(re.escape(prefix) + r'[A-Za-z0-9]+\.zip\Z')
created = set()
installed = False
apps = ['diary', 'practice', 'habits', 'lists', 'routines']
extra_days = 300
track_size = 8 * 1024 * 1024 - 64
work: Path


def adb(*args, data=None, check=True):
    return subprocess.run(['adb', '-s', serial, *args], input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, timeout=90, check=check).stdout


def shell(cmd, **kw):
    return adb('shell', cmd, **kw).decode().strip()


def active():
    row = shell('dumpsys activity activities | grep mResumedActivity', check=False)
    return next((p for p in [pkg, *pickers] if ' ' + p + '/' in row), '')


def wait(fn, seconds=28):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = fn()
        if result:
            return result
        time.sleep(.2)
    print('  state', json.dumps(read(), sort_keys=True)[:400], 'active', active(), flush=True)
    try:
        inspect()
    except Exception as error:
        print('  inspect failed', error, flush=True)
    raise TimeoutError('expected test state not reached')


def start(mode):
    print('start', mode, flush=True)
    shell('am force-stop ' + pkg)
    shell(f'run-as {pkg} mkdir -p {base}')
    shell(f'run-as {pkg} rm -f {base}test-observation')
    for key, value in [('guide', '{"version":1,"step":3,"done":true}'), ('backup-case', mode)]:
        shell(f"run-as {pkg} sh -c 'cat > {base}{key}'", data=value.encode())
    shell('am start -W -n ' + activity)
    wait(lambda: active() in [pkg, *pickers])


def read():
    try:
        return json.loads(shell(f'run-as {pkg} cat {base}test-observation', check=False))
    except ValueError:
        return {}


def controls():
    assert active() in pickers
    deadline = time.monotonic() + 90
    pat = re.compile(rb'(text|content-desc)=' + bytes([34]) + rb'[^' + bytes([34]) + rb']{2,}' + bytes([34]))
    raw = b''
    attempt = 0
    while True:
        attempt += 1
        raw = adb('exec-out', 'uiautomator', 'dump', '/dev/tty')
        if b'<?xml' not in raw or b'</hierarchy>' not in raw or not pat.search(raw):
            if time.monotonic() >= deadline:
                raise AssertionError('uiautomator dump failed (null root)')
            time.sleep(min(.8 + attempt * .5, 3))
        else:
            break
    root = ET.fromstring(raw[raw.index(b'<?xml'):raw.index(b'</hierarchy>') + 12])
    return [n.attrib for n in root.iter('node')]

def inspect():
    if active() in pickers:
        for n in controls():
            rid = n['resource-id'].split('/')[-1]
            if rid and rid not in ['title', 'summary', 'date', 'icon', 'thumbnail'] or n['text'].startswith(prefix):
                print(rid, n['bounds'], n['text'] if n['text'].startswith(prefix) else '')
    elif active() == pkg:
        print(read(), shell(f'run-as {pkg} ls files/ziran', check=False))


def reserve(name):
    assert own.fullmatch(name)
    path = folder + '/' + name
    assert shell(f'test ! -e {path} && echo safe') == 'safe'
    created.add(path)
    return path


def upload(tag, data):
    path = reserve(prefix + tag + '.zip')
    shell('cat > ' + path, data=data)
    shell('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://' + path)
    return path.split('/')[-1]


def download_listing():
    return set(shell('ls -1 ' + folder + ' 2>/dev/null', check=False).splitlines())


def pull(name):
    assert own.fullmatch(name)
    local = work / name
    size = ''
    for _ in range(20):
        now = shell('stat -c %s ' + folder + '/' + name + ' 2>/dev/null', check=False)
        if now and now == size:
            break
        size = now
        time.sleep(1)
    for attempt in range(3):
        result = subprocess.run(['adb', '-s', serial, 'pull', folder + '/' + name, str(local)],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120)
        if result.returncode == 0:
            return local
        print('  pull failed:', result.stderr.decode(errors='replace').strip()[:200], flush=True)
        print('  remote:', shell(f'ls -l {folder}/{name} 2>&1', check=False)[:200], flush=True)
        time.sleep(2)
    raise AssertionError('adb pull failed for ' + name)


def records(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        return {n: hashlib.sha256(z.read(n)).hexdigest()
                for n in z.namelist() if n != 'manifest.json'}


def compare(got, expected, label):
    if got == expected:
        return
    names = sorted(n for n in set(got) | set(expected) if got.get(n) != expected.get(n))
    raise AssertionError(label + ' differs: ' + ', '.join(names))


def fixture_photo():
    # The same synthetic PNG the legacy fixture embeds through its database.
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    width, height = 256, 128
    rows = (b'\0' + bytes([40, 150, 110]) * width) * height
    header = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) +
            chunk(b'IDAT', zlib.compress(rows, 0)) + chunk(b'IEND', b''))


def legacy():
    return subprocess.check_output(['../../ziran/ziran/tools/private-app', 'sh', '-c',
                                    'cat "$(python3 tests/check-backup.py --fixture-photo)"'])


def tap(x, y, where=pickers):
    assert active() in where
    shell(f'input tap {int(x)} {int(y)}')


def hit(n):
    x, y, r, b = map(int, re.findall(r'\d+', n['bounds']))
    tap((x + r) / 2, (y + b) / 2)


def downloads():
    tap(49, 100)
    time.sleep(1.2)
    names = ['Downloads', 'Descargas', 'Descargas del dispositivo', 'Heruntergeladen',
             'Baixados', 'Scaricati']
    node = next((n for n in controls() if n['text'] in names), None)
    assert node, 'no Downloads entry'
    hit(node)
    time.sleep(1)


def click(id):
    b = read()[id]
    tap((b['x'] + b['width'] / 2) * 1.75, (b['y'] + b['height'] / 2) * 1.75 + 45, [pkg])


def install(first=False):
    print('install fresh', flush=True)
    global installed
    if first:
        assert not shell('pm path ' + pkg, check=False), 'test package already present'
    else:
        assert installed
        assert 'Success' in shell('pm uninstall ' + pkg)
    assert b'Success' in adb('install', '-t', apk), 'APK install failed'
    installed = True


def track_wav():
    total = track_size
    body = bytearray()
    block = bytes(range(256)) * 32
    while len(body) < total:
        body += block
    header = (b'RIFF' + struct.pack('<I', 36 + total) + b'WAVEfmt ' +
              struct.pack('<IHHIIHH', 16, 1, 1, 22050, 44100, 2, 16) +
              b'data' + struct.pack('<I', total))
    return header + bytes(body[:total])


def day_list(count):
    start = date(2021, 1, 1)
    return [(start + timedelta(days=i)).isoformat() for i in range(count)]


def craft_wide(base_path, out_path):
    """A genuine export plus 300 synthetic diary days and one synthetic music track."""
    wav = track_wav()
    with zipfile.ZipFile(base_path) as src:
        items = [(n, src.read(n)) for n in src.namelist()]
    for index, (name, data) in enumerate(items):
        if name == 'diary/diary.json':
            doc = json.loads(data)
            doc['days'].extend({'date': day, 'updated': day + 'T12:00:00Z',
                                'text': 'QA synthetic day %d of the transfer matrix.' % (i + 1),
                                'handwriting': [], 'versions': []}
                               for i, day in enumerate(day_list(extra_days)))
            items[index] = (name, (json.dumps(doc, indent=2) + '\n').encode())
    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in items:
            z.writestr(name, data)
        z.writestr('practice/music.json', json.dumps(
            {'version': 1, 'tracks': [{'slot': 3, 'title': 'QA Track.wav',
                                       'file': 'music/03 QA Track.wav', 'size': len(wav)}]}, indent=2) + '\n')
        z.writestr('practice/music/03 QA Track.wav', wav)
    return wav


def craft_bads(wide_path):
    """Every invalid input the import must refuse, built from the good archive."""
    with zipfile.ZipFile(wide_path) as src:
        items = [(n, src.read(n)) for n in src.namelist()]

    def variant(name, change=lambda n, d: d, extra=()):
        path = work / ('bad-' + name + '.zip')
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
            for entry, data in items:
                data = change(entry, data)
                if data is not None:
                    z.writestr(entry, data)
            for entry, data in extra:
                z.writestr(entry, data)
        return path

    path = work / 'bad-foreign.zip'
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('about.txt', 'not a backup')
    bads = [('Foreign', path, 'backup_invalid'),
            ('Broken', variant('Broken', lambda n, d: b'{' if n == 'lists/lists.json' else d),
             'backup_invalid')]

    def newer(n, d):
        if n != 'manifest.json':
            return d
        doc = json.loads(d)
        doc['version'] = 2
        return (json.dumps(doc, indent=2) + '\n').encode()
    bads.append(('Newer', variant('Newer', newer), 'backup_newer'))

    def wrong_photo(n, d):
        return d[:-1] + bytes([d[-1] ^ 1]) if n.startswith('diary/photos/') else d
    bads.append(('Wrongphoto', variant('Wrongphoto', wrong_photo), 'backup_invalid'))
    bads.append(('Unsafe', variant('Unsafe', extra=[('../escape', b'no')]), 'backup_invalid'))
    bads.append(('Huge', variant('Huge', extra=[('lists/large.txt', b'0' * (16 * 1024 * 1024))]),
                 'backup_invalid'))
    path = work / 'bad-truncated.zip'
    path.write_bytes((work / 'wide.zip').read_bytes()[:100])
    bads.append(('Truncated', path, 'backup_invalid'))
    return bads


def chose_ok():
    end = time.monotonic() + 20
    while time.monotonic() < end:
        if active() == pkg or read().get('notice'):
            return True
        time.sleep(.25)
    return False


def pick(name):
    wait(lambda: active() in pickers, 30)
    time.sleep(1.2)
    for attempt in range(2):
        node = next((n for n in controls() if n['text'] == name), None)
        if not node and attempt == 0:
            print('  initial view lacks the file, opening Downloads', flush=True)
            downloads()
            continue
        if node:
            time.sleep(.3)
            hit(node)
            if chose_ok():
                return
        print('  tile tap failed, searching', flush=True)
        search = next((n for n in controls() if n['resource-id'].endswith(':option_menu_search')), None)
        if search:
            hit(search)
            time.sleep(1.2)
        field = next((n for n in controls() if n.get('class', '').endswith('EditText')), None)
        if field:
            hit(field)
            time.sleep(.3)
            shell('input text ' + name[:-4])
            time.sleep(2.5)
            node = next((n for n in controls() if n['text'] == name), None)
            if node:
                time.sleep(.3)
                hit(node)
                if chose_ok():
                    return
        print('  search did not select', flush=True)
    inspect()
    raise AssertionError('could not choose ' + name)


def import_zip(name, expect='backup_imported', mode='import', seconds=28):
    start(mode)
    pick(name)
    def settled():
        state = read()
        return state if (state.get('confirm') or {}).get('width', 0) > 0 or state.get('notice') else None
    state = wait(settled, seconds)
    if state.get('notice'):
        assert state['notice'] == expect, state
        return state
    print('  preview', json.dumps(state.get('preview'), sort_keys=True), flush=True)
    click('confirm')
    wait(lambda: read().get('notice') == expect, seconds)
    return read()


def save_dialog(name):
    wait(lambda: read().get('phase') == 'saving')
    wait(lambda: active() in pickers, 30)
    time.sleep(1.5)
    field = None
    for _ in range(8):
        nodes = controls()
        field = next((n for n in nodes if n['resource-id'].endswith(':title')
                      and n['text'].startswith('breeze-')), None)
        if not field:
            field = next((n for n in nodes if n.get('class', '').endswith('EditText')), None)
        if field:
            break
        time.sleep(1.5)  # the save bar can lag behind the directory listing
    nodes = controls()
    field = next((n for n in nodes if n['resource-id'].endswith(':title')
                  and n['text'].startswith('breeze-')), None)
    if not field:
        field = next((n for n in nodes if n.get('class', '').endswith('EditText')), None)
    if not field:
        inspect()
        raise AssertionError('save title field not found')
    hit(field)
    time.sleep(.4)
    shell('input keyevent 123')
    shell('input keyevent --longpress 67 67')
    shell('input keyevent ' + '67 ' * 23 + '67')
    shell('input text ' + name)
    time.sleep(.4)
    if 'mInputShown=true' in shell('dumpsys input_method | grep mInputShown'):
        shell('input keyevent 4')
        time.sleep(.5)
    nodes = controls()
    save = next((n for n in nodes if n['resource-id'].endswith(':button1')
                 or n['text'].upper() in ('SAVE', 'GUARDAR', 'SPEICHERN')), None)
    if not save:
        inspect()
        raise AssertionError('save button not found')
    hit(save)


def export_zip(name, uncheck=()):
    reserve(name)
    start('export')
    wait(lambda: read().get('phase') == 'export' and (read().get('confirm') or {}).get('width', 0) > 0)
    for app in uncheck:
        click(app)
        time.sleep(.7)
        if app == 'habits':
            wait(lambda: not read()['checked'])
    click('confirm')
    save_dialog(name)
    wait(lambda: read().get('notice') == 'backup_saved', 60)


def wait_cancelled():
    # Android can resume the activity before the next frame polls the picker.
    wait(lambda: active() == pkg)
    def settled():
        state = read()
        return state if state.get('phase') == 'idle' or state.get('notice') else None
    state = wait(settled, 5)
    assert state.get('phase') == 'idle' and not state.get('notice'), state


def cancel_open():
    start('import')
    wait(lambda: active() in pickers, 30)
    time.sleep(1)
    shell('input keyevent 4')
    wait_cancelled()
    assert not shell(f'run-as {pkg} test -e {base}import && echo marker', check=False), \
        'cancel left an import marker'
    print('  open dialog cancel ok', flush=True)


def cancel_save():
    before = {n for n in download_listing() if own.fullmatch(n)}
    start('export')
    wait(lambda: read().get('phase') == 'export' and (read().get('confirm') or {}).get('width', 0) > 0)
    click('confirm')
    wait(lambda: read().get('phase') == 'saving')
    wait(lambda: active() in pickers, 30)
    time.sleep(1)
    cancel = next((n for n in controls() if n['resource-id'].endswith(':button2')
                   or n['text'].upper() in ('CANCEL', 'CANCELAR', 'ABBRECHEN', 'ANNULER')), None)
    if cancel:
        hit(cancel)
    else:
        shell('input keyevent 4')
    wait_cancelled()
    added = {n for n in download_listing() if own.fullmatch(n)} - before
    assert not added, ('cancel saved a file', added)
    print('  save dialog cancel ok', flush=True)


def kill_import(name):
    start('import')
    pick(name)
    wait(lambda: (read().get('confirm') or {}).get('width', 0) > 0)
    click('confirm')
    progress = wait(lambda: read().get('progress'), 30)
    print('  killed during import, progress ' + progress, flush=True)
    shell('am force-stop ' + pkg)
    wait(lambda: active() != pkg, 10)


def run():
    print('prefix', prefix, flush=True)
    install(first=True)

    # 1. Old 2.1.62 ZIP into a fresh profile.
    archive = legacy()
    old_name = upload('Old', archive)
    state = import_zip(old_name)
    assert all(state['preview'][app] == (-1 if app == 'routines' else 1) for app in apps), state
    photo = fixture_photo()
    assert state['preview']['photos'] == 1, state
    assert state['preview']['photoBytes'] == len(photo), state
    time.sleep(3)  # let the normal achievement poll record the new awards

    # 2. System save dialog: export all apps, including the photo.
    export_zip(prefix + 'Base.zip')
    base_zip = pull(prefix + 'Base.zip')
    base_records = records(base_zip)
    assert any(n.startswith('diary/photos/') for n in base_records), sorted(base_records)
    assert not any(n.startswith('practice/music/') for n in base_records), sorted(base_records)
    with zipfile.ZipFile(base_zip) as z:
        blob = b''.join(z.read(n) for n in z.namelist() if n != 'manifest.json')
    assert b'secret' not in blob and b'local-a' not in blob, 'private data in the export'

    # 3. Synthetic wide archive: 300 more days and one music track.
    wav = craft_wide(base_zip, work / 'wide.zip')
    wide_name = upload('Wide', (work / 'wide.zip').read_bytes())
    state = import_zip(wide_name)
    assert state['preview']['diary'] == extra_days + 1, state
    assert state['preview']['tracks'] == 1 and state['preview']['trackBytes'] == len(wav), state
    assert state['amount'] >= extra_days, state
    assert state['missing'] == 0, state
    time.sleep(3)

    # 4. Repeating the import changes nothing.
    state = import_zip(wide_name)
    assert state['amount'] == 0, state

    # 5. Two re-exports must match entry by entry, with the same file hashes.
    export_zip(prefix + 'All1.zip')
    all_zip = pull(prefix + 'All1.zip')
    all_records = records(all_zip)
    export_zip(prefix + 'All2.zip')
    assert records(pull(prefix + 'All2.zip')) == all_records, 're-export differs'
    with zipfile.ZipFile(all_zip) as z:
        music = json.loads(z.read('practice/music.json'))
        assert music['tracks'], 're-export lists no music tracks'
        for track in music['tracks']:
            assert z.read('practice/' + track['file']) == wav, 'music hash'
        png = next(n for n in z.namelist() if n.startswith('diary/photos/'))
        assert z.read(png) == photo, 'photo hash'

    # 6. Invalid input is refused without changing anything.
    for tag, path, expect in craft_bads(work / 'wide.zip'):
        name = upload(tag, path.read_bytes())
        state = import_zip(name, expect=expect, seconds=90)
        assert not state.get('progress'), state
        print('  invalid ' + tag + ' refused', flush=True)

    # 7. Cancel the open and save dialogs.
    cancel_open()
    cancel_save()

    # 8. Nothing above changed the profile: the next export still matches.
    export_zip(prefix + 'Afterbad.zip')
    assert records(pull(prefix + 'Afterbad.zip')) == all_records, 'profile changed'

    # 9. Each app alone: selective exports first, then a fresh import each.
    solos = {}
    for app in apps:
        solo = prefix + app.capitalize() + '.zip'
        export_zip(solo, uncheck=[a for a in apps if a != app])
        expected = {n: h for n, h in all_records.items() if n.startswith(app + '/')}
        assert expected and records(pull(solo)) == expected, app
        solos[app] = (solo, expected)
        print('  single ' + app + ' export ok', flush=True)
    finish(solos, all_zip)


def finish(solos, combined):
    for app, (solo, expected) in solos.items():
        install(first=not installed)
        from_host = isinstance(solo, Path)
        if from_host:
            solo = upload(app.capitalize(), solo.read_bytes())
        state = import_zip(solo)
        assert state['preview'][app] >= (0 if app == 'routines' else 1), state
        assert all(state['preview'][a] == -1 for a in apps if a != app), state
        if from_host and app == apps[0]:
            # Cross-platform fixtures skip run(), including its cancellation checks.
            cancel_open()
            cancel_save()
        again = prefix + app.capitalize() + '2.zip'
        export_zip(again, uncheck=[a for a in apps if a != app])
        compare(records(pull(again)), expected, app + ' re-export')
        print('  single ' + app + ' round trip ok', flush=True)

    # 10. An account change during import is refused.
    wide_name = upload('Combined', combined.read_bytes())
    start('switch')
    pick(wide_name)
    wait(lambda: read().get('notice') == 'backup_account', 40)
    print('  account switch guard ok', flush=True)

    recovery(combined)


def recovery(combined):
    # Compare a real export before and after interruption. The expanded fixture
    # predates normalization and the achievement poll on the exporting device.
    install(first=not installed)
    wide_name = upload('Recovery', combined.read_bytes())
    kill_import(wide_name)
    start('recovery')
    wait(lambda: read().get('notice') == 'backup_interrupted', 30)
    print('  recovery marker accepted', flush=True)
    state = import_zip(wide_name)
    assert state['notice'] == 'backup_imported', state
    time.sleep(3)
    export_zip(prefix + 'Resumed.zip')
    resumed = pull(prefix + 'Resumed.zip')
    def awards(archive):
        with zipfile.ZipFile(archive) as z:
            rows = json.loads(z.read('practice/awards.json'))['awards']
            return {row['id']: row for row in rows}
    before, after = awards(combined), awards(resumed)
    for key in sorted(set(before) | set(after)):
        if before.get(key) != after.get(key):
            print('Award difference', key, before.get(key), after.get(key), flush=True)
    compare(records(resumed), records(combined), 'recovered data')


def large_diary():
    from large_diary import fixture
    path = work / 'pictures.zip'
    size = fixture(path)
    available = int(shell('df -k /data | tail -1').split()[3])
    assert available > 1024 * 1024, 'insufficient room for the disposable photo test'
    install(first=True)
    name = upload('Pictures', path.read_bytes())
    for expected in (None, 400, 0):
        start('import')
        pick(name)
        then = time.monotonic()
        wait(lambda: (read().get('confirm') or {}).get('width', 0) > 0 or read().get('notice'), 240)
        state = read()
        assert not state['notice'] and state['preview']['diary'] == 200, state
        assert state['preview']['photos'] == 200 and state['preview']['photoBytes'] == size, state
        print('photo preview seconds', round(time.monotonic() - then, 2))
        then = time.monotonic()
        click('confirm')
        seen = set()

        def progress():
            state = read()
            match = re.fullmatch(r'(\d+) / 200', state.get('progress', ''))
            if match:
                count = int(match[1])
                seen.add(count)
                if expected is None and 0 < count < 200 and (state.get('cancelImport') or {}).get('width'):
                    return True
            return state.get('phase') == 'idle' and state.get('notice')

        wait(progress, 240)
        if expected is None:
            assert seen and max(seen) < 200, seen
            click('cancelImport')
            wait(lambda: read().get('phase') == 'idle', 30)
            assert not read()['notice'], read()
            print('PASS cancelled during photo writes at', max(seen))
            continue
        state = read()
        assert state['notice'] == 'backup_imported' and state['amount'] == expected, state
        assert not state['missing'] and (not expected or len(seen) > 1), state
        elapsed = round(time.monotonic() - then, 2)
        pid = shell('pidof ' + pkg)
        assert pid.isdecimal(), pid
        peak = shell(f'run-as {pkg} grep VmHWM /proc/{pid}/status', check=False)
        print('PASS photo merge', expected, 'in', elapsed, 'seconds', peak or 'peak unavailable')


def large_habits():
    from large_habits import fixture
    path = work / 'large.zip'
    fixture(path)
    available = int(shell('df -k /data | tail -1').split()[3])
    print('free before test', available // 1024, 'MiB')
    assert available > 256 * 1024, 'insufficient room for the disposable app and test data'
    install(first=True)
    name = upload('Large', path.read_bytes())
    def preview():
        start('import')
        pick(name)
        then = time.monotonic()
        def ready():
            state = read()
            if state.get('progress', '').endswith('%'):
                seen.add(state['progress'])
            return (state.get('confirm') or {}).get('width', 0) > 0 or state.get('notice')
        seen = set()
        wait(ready, 240)
        assert len(seen) > 1, seen
        state = read()
        assert state['preview']['habits'] == 60 and not state.get('notice'), state
        print('preview seconds', round(time.monotonic() - then, 2))
    def merge():
        then = time.monotonic()
        click('confirm')
        def finished():
            state = read()
            if state.get('progress', '').endswith('%'):
                seen.add(state['progress'])
            return state.get('phase') == 'idle' and state.get('notice')
        seen = set()
        wait(finished, 240)
        assert len(seen) > 1, seen
        state = read()
        print('merge seconds', round(time.monotonic() - then, 2), state['notice'], state['amount'])
        return state
    # Stop a real merge after the preview. The only profile belongs to this test.
    preview()
    click('confirm')
    wait(lambda: read().get('phase') == 'working' and read().get('progress'), 45)
    shell('am force-stop ' + pkg)
    start('reopened')
    wait(lambda: read().get('notice') == 'backup_interrupted', 30)
    print('PASS interrupted import was reported')
    preview()
    # Only the app-private Habits folder becomes read-only, never fill the phone.
    directory = 'files/ziran/habits'
    shell(f'run-as {pkg} chmod 500 {directory}')
    try:
        assert merge()['notice'] == 'backup_failed'
    finally:
        shell(f'run-as {pkg} chmod 700 {directory}')
    for expected in (43860, 0):
        preview()
        state = merge()
        assert state['notice'] == 'backup_imported' and state['amount'] == expected, state
    print('PASS failed write, retry, 60 habits, 43,800 days, unchanged repeat')


def cleanup():
    # No directory sweep. Only the paths reserved for this run may be removed.
    try:
        for path in sorted(created):
            assert path.startswith(folder + '/') and own.fullmatch(path[len(folder) + 1:])
            shell('rm -f ' + path)
        assert not any(own.fullmatch(name) for name in download_listing()), 'test file left behind'
    finally:
        shutil.rmtree(work, ignore_errors=True)
        if installed:
            assert 'Success' in shell('pm uninstall ' + pkg)
            assert not shell('pm path ' + pkg, check=False), 'test package left behind'
            print('removed test package and files', flush=True)


def from_linux(binary):
    # Generate canonical archives on Linux before importing each on the phone.
    with tempfile.TemporaryDirectory(prefix='breeze-linux-', dir='/tmp') as root:
        subprocess.run(['../../ziran/ziran/tools/private-app', '--folder', root, 'python3', '-B',
                        'tests/check-backup.py', binary, '--device-fixture'], check=True)
        data = Path(root) / 'data'
        solos = {}
        for app in apps:
            archive = data / (app + '.zip')
            solos[app] = (archive, records(archive))
        if sys.argv[1] == '--recovery':
            recovery(data / 'all.zip')
        else:
            finish(solos, data / 'all.zip')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('The device checks require Python assertions')
    assert adb('get-serialno').decode().strip() == serial
    assert not shell('pm path ' + pkg, check=False), 'test package already present'
    if len(sys.argv) == 3 and sys.argv[1] in ('--large-habits', '--large-diary'):
        apk = sys.argv[2]
    permissions = subprocess.check_output(['aapt', 'dump', 'permissions', apk])
    assert ('package: ' + pkg).encode() in permissions.splitlines()
    assert b'android.permission.INTERNET' not in permissions
    work = Path(tempfile.mkdtemp(prefix='breezeqa-'))
    try:
        if len(sys.argv) == 3 and sys.argv[1] in ('--from-linux', '--recovery'):
            from_linux(sys.argv[2])
            print('PASS Linux to Moto', sys.argv[1])
        elif len(sys.argv) == 3 and sys.argv[1] == '--large-habits':
            large_habits()
        elif len(sys.argv) == 3 and sys.argv[1] == '--large-diary':
            large_diary()
        elif len(sys.argv) == 1:
            run()
            print('PASS Moto backup transfer matrix')
        else:
            raise SystemExit('Use --from-linux or --recovery with <backup-shell>, or no arguments')
    finally:
        cleanup()
