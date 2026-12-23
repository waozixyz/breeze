"""Linux round trip through the production shell, real GTK pickers and isolated profiles.

Build tests/backup-shell.test.tsx --target native -o build/backup-shell, then
../../ziran/tools/private-app python3 tests/check-backup.py build/backup-shell
"""
import hashlib
import json
import os
from pathlib import Path
import select
import sqlite3
import subprocess
import sys
import tempfile
import time
import zipfile


binary = Path(sys.argv[1]).resolve()
base = Path(os.environ['XDG_DATA_HOME'])
assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0' and base.parent == Path.home().parent
assert os.environ['DISPLAY'] not in (':0', ':0.0')
work = Path(tempfile.mkdtemp(dir=base))


def legacy():
    # Reuse the synthetic schema and rows in the legacy reader test.
    sql = Path(__file__).with_name('older-backup.test.ts').read_text().split('db.exec(`')[1].split('`')[0]
    db = sqlite3.connect(work / 'sample.db')
    db.executescript(sql)
    text = json.dumps(dict(version=1, date='2020-09-13', text='Walk by the river', photos=[])).encode()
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


def run(profile, mode, name='', omit=False, expect='', kill=False):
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
        if mode in ('import', 'switch'):
            wait(lambda s: s.get('phase') == 'picking')
            choose('Import data', work / name, p)
        if expect:
            wait(lambda s: s.get('notice') == expect)
            return state
        wait(lambda s: s.get('phase') == mode and (s.get('confirm') or {}).get('width', 0) > 0)
        time.sleep(.25)
        if omit:
            click('habits')
            wait(lambda s: not s['checked'])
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
        if name == "inbe-old.zip":
            # Let the normal two-second achievement poll record the new Habits awards.
            time.sleep(3)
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


legacy()
old = run('first', 'import', 'inbe-old.zip')
apps = ['diary', 'practice', 'habits', 'lists']
assert all(old['preview'][key] == 1 for key in apps), old
run('first', 'export', 'all.zip')
one = records('all.zip')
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
run('first', 'export', 'partial.zip', omit=True)
assert not any(k.startswith('habits/') for k in records('partial.zip'))
run('partial', 'import', 'all.zip', omit=True)
assert run('partial', 'export', 'subset.zip')['preview']['habits'] == 0
for failure in ['foreign', 'broken', 'unsafe', 'newer', 'huge']:
    with zipfile.ZipFile(work / 'bad.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        if failure != 'foreign':
            z.writestr('manifest.json', json.dumps(dict(format='breeze-export', version=2 if failure == 'newer' else 1, apps=dict.fromkeys(apps, 1), missing=0)))
            for key, text in one.items():
                z.writestr(key, b'{' if key == 'lists/lists.json' and failure == 'broken' else text)
        if failure == 'unsafe':
            z.writestr('../escape', 'no')
        if failure == 'huge':
            z.writestr('lists/large.txt', b'0' * (16 * 1024 * 1024))
    run('bad', 'import', 'bad.zip', expect='backup_newer' if failure == 'newer' else 'backup_invalid')
run('switch', 'switch', 'all.zip', expect='backup_account')
run('interrupted', 'import', 'all.zip', kill=True)
run('interrupted', 'recovery', expect='backup_interrupted')
run('interrupted', 'import', 'all.zip')
run('interrupted', 'export', 'resumed.zip')
assert records('resumed.zip') == one
print('PASS Breeze backup shell')
