'''Background saves and local clearing for the disposable debug app on the USB Moto.

Own install only: xyz.waozi.inbe.backupcheck (build/background-check.apk) with
run-as seeded guide and only generated guest data. Ten quick Habits taps, then
Home, force-stop and reopen must keep all ten; the last character typed into
Diary must survive the same trip; clearing must confirm, restart the app and
show the actual first-run guide in the restarted process, with the stored
completed habit days gone. Guest only: no accounts, no server, no device
settings, no other packages, no screen capture, and nothing installed or
removed but this package. No log buffer is ever cleared; the shell observations
are read only for the process ids this run launched.
'''
import json
import subprocess
import time
from pathlib import Path

serial = 'ZE2223BQZT'
pkg = 'xyz.waozi.inbe.backupcheck'
activity = pkg + '/com.ziran.app.ZxActivity'
apk = Path('build/background-check.apk')
base = 'files/ziran/breeze/'
owned = ('breeze', 'practice', 'habits', 'diary', 'lumi')
columns = (362, 451)                      # first two day cells of the overview
rows = [303 + 105 * n for n in range(5)]  # the five starter habits
apos = chr(39)
pids = set()


def adb(*args, data=None, check=True):
    return subprocess.run(['adb', '-s', serial, *args], input=data, timeout=90,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          check=check).stdout

def shell(cmd, **kw):
    return adb('shell', cmd, **kw).decode(errors='replace').strip()

def active():
    row = shell('dumpsys activity activities | grep mResumedActivity', check=False)
    return pkg if ' ' + pkg + '/' in row else ''

def read():
    raw = adb('exec-out', 'run-as ' + pkg + ' cat ' + base + 'test-observation',
              check=False)
    try:
        return json.loads(raw.decode()) if raw.strip() else {}
    except ValueError:
        return {}

def wait(fn, seconds=30, description='expected test state not reached'):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = fn()
        if result:
            return result
        time.sleep(0.25)
    fg = active() or 'none'
    raise AssertionError(description + '; foreground=' + fg +
                         ' observation=' + json.dumps(read())[:300])

def start(mode):
    print('start', mode, flush=True)
    shell('am force-stop ' + pkg)
    shell('run-as ' + pkg + ' mkdir -p ' + base)
    shell('run-as ' + pkg + ' rm -f ' + base + 'test-observation')
    for key, value in [('guide', json.dumps({'version': 1, 'step': 3, 'done': True},
                                            separators=(',', ':'))),
                       ('backup-case', mode)]:
        shell('run-as ' + pkg + ' sh -c ' + apos + 'cat > ' + base + key + apos,
              data=value.encode())
    shell('am start -W -n ' + activity)
    wait(lambda: active() == pkg, 20, 'the test app did not open')
    seen_pid()

def exists(path):
    return shell('run-as ' + pkg + ' sh -c ' + apos + 'test -e ' + path +
                 ' && echo yes' + apos, check=False) == 'yes'

def files(folder, pattern=''):
    extra = ' -name ' + apos + pattern + apos if pattern else ''
    listing = adb('exec-out', 'run-as ' + pkg + ' find ' + folder + ' -type f' + extra,
                  check=False)
    return sorted(line for line in listing.decode(errors='replace').splitlines()
                  if line.strip())

def cat(path):
    return adb('exec-out', 'run-as ' + pkg + ' cat ' + apos + path + apos, check=False)

def habits_days():
    days, habits = set(), 0
    for path in files('files/ziran/habits', '*habits-v1.json'):
        try:
            records = json.loads(json.loads(cat(path).decode())['records'])
        except (ValueError, KeyError):
            continue
        habits = max(habits, len(records.get('habits', [])))
        for day in records.get('days', []):
            if day.get('completed'):
                days.add((day.get('habit_id'), day.get('local_date')))
    return habits, days

def ten_days():
    habits, days = habits_days()
    return days if habits == 5 and len(days) == 10 else None

def is_day_name(name):
    stem = name[:-5] if name.endswith('.json') else ''
    parts = stem.split('-')
    return (len(parts) == 3 and [len(part) for part in parts] == [4, 2, 2]
            and all(part.isdigit() for part in parts))

def diary_texts():
    texts = []
    for folder in ('files/ziran/diary', 'files/ziran/diary-local'):
        for path in files(folder):
            name = path.rsplit('/', 1)[-1]
            if name != 'draft-v1.json' and not is_day_name(name):
                continue
            try:
                parsed = json.loads(cat(path).decode())
            except ValueError:
                continue
            pending = [parsed]
            while pending:
                item = pending.pop()
                if isinstance(item, dict):
                    for key, value in item.items():
                        if key == 'text' and isinstance(value, str):
                            texts.append(value)
                        else:
                            pending.append(value)
                elif isinstance(item, list):
                    pending.extend(item)
    return texts

def tap(x, y):
    assert active() == pkg, 'the test app is not in front'
    shell('input tap ' + str(int(x)) + ' ' + str(int(y)))

def click(key):
    box = wait(lambda: read().get(key), 15, 'the ' + key + ' control never appeared')
    tap((box['x'] + box['width'] / 2) * 1.75,
        (box['y'] + box['height'] / 2) * 1.75 + 45)

def home_and_force_stop():
    assert active() == pkg, 'the test app is not in front'
    shell('input keyevent 3')  # Home; the app must flush while backgrounding
    time.sleep(1.2)
    shell('am force-stop ' + pkg)
    time.sleep(0.4)

def pid():
    return shell('pidof ' + pkg, check=False)

def seen_pid():
    current = pid()
    if current:
        pids.update(current.split())
    return current

def changed_pid(old):
    current = seen_pid()
    return current if current and current != old else None

def logcat(*args):
    return adb('logcat', *args, check=False).decode(errors='replace')

def pid_of(line):
    inside = line.split('(', 1)[1].split(')', 1)[0].strip() if '(' in line else ''
    return inside if inside.isdigit() else ''

def backup_states(app_pid):
    states = []
    for line in logcat('-d', '-v', 'brief', '-s', 'Ziran').splitlines():
        if 'BACKUP ' not in line or pid_of(line) != app_pid:
            continue
        try:
            states.append(json.loads(line.split('BACKUP ', 1)[1]))
        except ValueError:
            continue
    return states

def guide_open(states):
    return bool(states) and states[-1].get('guide') is True

def habit_flush():
    print('habits: ten taps, Home, force-stop, reopen', flush=True)
    start('habits')
    wait(lambda: habits_days()[0] == 5, 20, 'the starter habits never appeared')
    assert not habits_days()[1], 'a fresh install already holds completed days'
    assert active() == pkg, 'the test app is not in front'
    shell('; '.join('input tap ' + str(x) + ' ' + str(y)
                    for y in rows for x in columns))
    time.sleep(0.5)
    print('days saved before Home:', sorted(habits_days()[1]), flush=True)
    home_and_force_stop()
    try:
        days = wait(ten_days, 15, 'the ten taps did not all survive the force-stop')
    except AssertionError:
        raise AssertionError('the ten taps did not all survive; storage now: '
                             + repr(habits_days()))
    print('all ten taps survived:', len(days), 'days', flush=True)

def diary_flush():
    print('diary: last typed character, Home, force-stop, reopen', flush=True)
    start('diary')
    time.sleep(2)
    tap(360, 600)  # the text of the open day
    assert active() == pkg, 'the test app is not in front before typing'
    shell('input text Z')
    time.sleep(0.5)
    print('stored diary text before Home:', diary_texts(), flush=True)
    home_and_force_stop()
    start('diary')
    try:
        wait(lambda: any('Z' in text for text in diary_texts()), 15,
             'Diary lost the last typed character')
    except AssertionError:
        raise AssertionError('Diary lost the last typed character; stored texts: '
                             + repr(diary_texts()))
    print('the last typed character survived:', diary_texts(), flush=True)

def local_clearing():
    print('clear: confirmation, restart, first-run guide', flush=True)
    start('clear')
    before = shell('run-as ' + pkg + ' ls files/ziran').split()
    assert any(name == part or name.startswith(part + '-')
               for name in before for part in owned), 'nothing to clear'
    kept_entity = 'entity' in before
    _, cleared_days = habits_days()
    old = seen_pid()
    assert old, 'the test app process is missing'
    click('clear')
    new = wait(lambda: changed_pid(old), 25, 'clearing did not restart the app')
    wait(lambda: active() == pkg, 20, 'the restarted app is not in front')
    wait(lambda: guide_open(backup_states(new)), 25,
         'the first-run guide did not open in the restarted app')
    assert any(state.get('guide') is False for state in backup_states(old)), 'no pre-clear guide state seen'
    wait(lambda: not habits_days()[1], 15, 'clearing kept the completed habit days')
    assert kept_entity == ('entity' in shell('run-as ' + pkg + ' ls files/ziran').split()), 'the Entity store changed'
    print('clearing restarted into the first-run guide;', cleared_days,
          'completed days are gone', flush=True)

def owned_crash(line):
    inside = pid_of(line)
    return not inside or inside in pids

if __name__ == '__main__':
    assert adb('get-serialno').decode().strip() == serial, 'the Moto is not attached'
    assert not shell('pm path ' + pkg, check=False), 'the test package is already installed'
    assert apk.exists(), str(apk) + ' is missing; build it first'
    assert b'Success' in adb('install', '-t', str(apk)), 'install failed'
    try:
        habit_flush()
        diary_flush()
        local_clearing()
        crashes = [line for line in logcat('-b', 'crash', '-d').splitlines()
                   if pkg in line and owned_crash(line)]
        assert not crashes, 'the test app crashed: ' + crashes[0]
        print('background saves and local clearing verified', flush=True)
    finally:
        shell('am force-stop ' + pkg)
        removed = adb('uninstall', pkg, check=False)
        print('removed test package' if b'Success' in removed
              else 'UNINSTALL FAILED: ' + removed.decode(errors='replace'), flush=True)
