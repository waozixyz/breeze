"""Measure Habits on the physical Moto using disposable verification APKs only."""
import argparse
import datetime as dt
import fcntl
import hashlib
import json
from pathlib import Path
import random
import re
import shlex
import subprocess
import time


PACKAGE = 'xyz.waozi.inbx'
SERIAL = 'ZE2223BQZT'


def adb(*args, data=None):
    return subprocess.check_output(['adb', '-s', SERIAL, *args], input=data, timeout=90)


def shell(command):
    return adb('shell', command).decode().strip()


def foreground():
    if not shell(f'dumpsys activity activities | grep mResumedActivity | grep -F {PACKAGE}/'):
        raise RuntimeError('Test package left the foreground')


def tap(x, y, delay):
    foreground()
    shell(f'input tap {x} {y}')
    time.sleep(delay)


def launch(delay):
    shell(f'monkey -p {PACKAGE} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1')
    time.sleep(delay)
    foreground()


def fixture(template, size):
    document = json.loads(template)
    records = json.loads(document['records'])
    base = records['habits'][0]
    records['days'] = []
    records['habits'] = []
    rng = random.Random(7)
    now = int(time.time())
    today = dt.date.today()
    dates = [int((today - dt.timedelta(days=k)).strftime('%Y%m%d')) for k in range(1, 731)]
    for index in range(size):
        habit = dict(base, id=f'made{index:03}', name=f'Fixture {index + 1}',
                     sort_order=index, counter_enabled=False, updated_at=now,
                     deleted_at=0, deactivated=False)
        records['habits'].append(habit)
        for k, date in enumerate(dates, 1):
            if rng.random() < .6:
                records['days'].append(dict(habit_id=habit['id'], local_date=date,
                                           completed=True, count=1, session_count=0,
                                           updated_at=now-k*86400, completion_minute=600))
    document['records'] = json.dumps(records, separators=(',', ':'))
    return json.dumps(document, separators=(',', ':')).encode(), len(records['days'])


def seed(path, data):
    shell('am force-stop ' + PACKAGE)
    adb('shell', '-T', f"run-as {PACKAGE} sh -c 'cat > {path}'", data=data)
    if shell(f'run-as {PACKAGE} sha256sum {path}').split()[0] != hashlib.sha256(data).hexdigest():
        raise RuntimeError('Fixture write failed')


def presented(report):
    # SurfaceFlinger returns requested, actual and ready timestamps. A pending
    # frame has INT64_MAX in the presentation column. Older frames can linger.
    return {int(row[1]) for line in report.splitlines()
            if len(row := line.split()) == 3 and row[1].isdigit() and 0 < int(row[1]) < 2**63-1}


def swipe(layer, start, end):
    foreground()
    report = f'dumpsys SurfaceFlinger --latency {shlex.quote(layer)}'
    before, after = shell(f'{report}; echo BEGIN; input swipe 582 {start} 582 {end} 200; '
                          f'sleep 1.5; {report}').split('BEGIN')
    times = sorted(presented(after) - presented(before))
    foreground()
    if len(times) < 3:
        raise RuntimeError('Too few presented frames to compare')
    gaps = [round((b - a) / 1e6, 2) for a, b in zip(times, times[1:])]
    time.sleep(1.8)
    return dict(frames=len(times), max_ms=max(gaps), over_50_ms=sum(g > 50 for g in gaps))


def measure(apk, iteration):
    info = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True).splitlines()[0]
    if f"name='{PACKAGE}'" not in info:
        raise RuntimeError('Use a separate, debuggable verification APK')
    if shell('getprop ro.serialno') != SERIAL or shell('pm list packages ' + PACKAGE):
        raise RuntimeError('Expected the Moto with no existing verification install')
    if 'Success' not in adb('install', apk).decode():
        raise RuntimeError('Install failed')
    try:
        launch(11)
        tap(628, 125, 1)  # Dismiss first-run guide.
        tap(270, 1410, 5)
        foreground()
        files = shell(f'run-as {PACKAGE} find files/ziran/habits -type f').splitlines()
        paths = [p for p in files if re.fullmatch(r'files/ziran/habits/[a-zA-Z0-9_.-]*habits-v1\.json', p)]
        if len(paths) != 1:
            raise RuntimeError('Expected a unique disposable guest document')
        template = adb('exec-out', 'run-as', PACKAGE, 'cat', paths[0])
        for size in (60, 200):
            data, days = fixture(template, size)
            seed(paths[0], data)
            launch(26 if size == 200 else 12)
            tap(270, 1410, 20 if size == 200 else 10)
            foreground()
            layers = shell('dumpsys SurfaceFlinger --list').splitlines()
            layer, = [name for name in layers if PACKAGE in name and name.startswith('SurfaceView')
                      and 'Background' not in name]
            result = dict(run=iteration, version=info.split("versionName='")[1].split("'")[0],
                          habits=size, days=days, up=swipe(layer, 1200, 500), down=swipe(layer, 500, 1200))
            print(json.dumps(result), flush=True)
    finally:
        if 'Success' not in adb('uninstall', PACKAGE).decode():
            raise RuntimeError('Could not remove the disposable test installation')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', nargs='+', type=Path)
    parser.add_argument('--runs', type=int, choices=range(1, 4), default=1)
    args = parser.parse_args()
    with (Path.home() / '.cache/harmony/moto.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        for iteration in range(1, args.runs + 1):
            for apk in args.apk:
                measure(apk, iteration)


if __name__ == '__main__':
    main()
