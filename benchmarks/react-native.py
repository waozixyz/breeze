#!/usr/bin/env python3
"""Compare the stock React Native build of benchmarks/react-native/ with its Ziran build on one phone.

Both APKs come from the same source and run under their own package names, so an
installed Breeze stays untouched. Runs alternate between the apps. The script only
taps and presses keys, removes both apps and restores the screen timeout at the end.

  python3 benchmarks/react-native.py --serial SERIAL --rn A.apk --zx B.apk \\
      --output benchmarks/react-native-moto.json
"""

import argparse
import hashlib
import json
import re
import subprocess
import time
from pathlib import Path

APPS = {
    'rn': ('xyz.waozi.breeze.bench.rn', 'com.helloworld.MainActivity'),
    'zx': ('xyz.waozi.breeze.bench.zx', 'com.ziran.app.ZxActivity'),
}
# A pause between two drawn frames that long belongs to a phase without motion.
STILL_NS = 250_000_000


class Phone:
    def __init__(self, serial):
        self.serial = serial

    def adb(self, *arguments, check=True, timeout=300):
        return subprocess.run(
            ['adb', '-s', self.serial, *arguments],
            check=check, capture_output=True, text=True, timeout=timeout,
        ).stdout

    def shell(self, command, **options):
        return self.adb('shell', command, **options).replace('\r', '')

    def start(self, app):
        package, activity = APPS[app]
        return self.shell(f'am start -W -n {package}/{activity}')

    def stop(self):
        for package, _ in APPS.values():
            self.shell(f'am force-stop {package}')

    def cpu_seconds(self, app):
        pid = self.shell(f'pidof {APPS[app][0]}').split()[0]
        fields = self.shell(f'cat /proc/{pid}/stat').rsplit(')', 1)[1].split()
        ticks = int(self.shell('getconf CLK_TCK'))
        return (int(fields[11]) + int(fields[12])) / ticks

    def pss_kib(self, app):
        text = self.shell(f'dumpsys meminfo {APPS[app][0]}')
        return int(re.search(r'^\s*TOTAL(?: PSS:)?\s+(\d+)', text, re.M).group(1))

    def conditions(self):
        battery = self.shell('dumpsys battery')
        number = lambda name: int(re.search(rf'^\s*{name}: (\d+)', battery, re.M).group(1))
        return {
            'load': self.shell('cat /proc/loadavg').split()[:3],
            'battery_percent': number('level'),
            'battery_celsius': number('temperature') / 10,
        }

    def layer(self, app):
        """The surface that shows the app: a SurfaceView when it draws into one."""
        names = self.shell('dumpsys SurfaceFlinger --list').splitlines()
        own = [name for name in names if APPS[app][0] in name and '/' in name
               and not name.startswith(('ActivityRecord', 'Background', 'Task'))]
        views = [name for name in own if name.startswith('SurfaceView')
                 and 'Background' not in name]
        return (views or [name for name in own if '/' in name.split()[0]])[-1]

    def presents(self, layer):
        text = self.shell(f"dumpsys SurfaceFlinger --latency '{layer}'")
        rows = [line.split() for line in text.splitlines()[1:]]
        return {int(row[1]) for row in rows
                if len(row) == 3 and 0 < int(row[1]) < 2**63 - 1}


def percentile(values, share):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(share * (len(ordered) - 1)))]


def summary(values):
    return {'p50': percentile(values, .5), 'p90': percentile(values, .9),
            'p99': percentile(values, .99), 'min': min(values), 'max': max(values)}


def cold_starts(phone, runs):
    results = {app: [] for app in APPS}
    for turn in range(runs):
        for app in (list(APPS) if turn % 2 == 0 else list(APPS)[::-1]):
            phone.stop()
            time.sleep(1)
            text = phone.start(app)
            assert 'Status: ok' in text and 'LaunchState: WARM' not in text, text
            results[app].append(int(re.search(r'TotalTime: (\d+)', text).group(1)))
            time.sleep(1)
    phone.stop()
    return results


def session(phone, app, point, seconds):
    phone.stop()
    time.sleep(1)
    phone.start(app)
    time.sleep(3)
    before = phone.conditions()
    home = phone.pss_kib(app)
    phone.shell(f'input tap {point[0]} {point[1]}')
    time.sleep(1)
    layer = phone.layer(app)
    phone.shell(f"dumpsys SurfaceFlinger --latency-clear '{layer}'")
    phone.shell(f'dumpsys gfxinfo {APPS[app][0]} reset')
    cpu, begun, seen = phone.cpu_seconds(app), time.monotonic(), set()
    while time.monotonic() - begun < seconds:
        seen |= phone.presents(layer)
        time.sleep(1)
    seen |= phone.presents(layer)
    elapsed = time.monotonic() - begun
    cpu = phone.cpu_seconds(app) - cpu
    period = int(phone.shell(f"dumpsys SurfaceFlinger --latency '{layer}'").split()[0])
    stamps = sorted(seen)
    gaps = [b - a for a, b in zip(stamps, stamps[1:]) if b - a < STILL_NS]
    gfx = phone.shell(f'dumpsys gfxinfo {APPS[app][0]}')
    result = {
        'layer': layer,
        'seconds': round(elapsed, 1),
        'refresh_ms': period / 1e6,
        'frames': len(stamps),
        'interval_ms': {k: round(v / 1e6, 2) for k, v in summary(gaps).items()},
        'late_frames': sum(gap > 1.5 * period for gap in gaps),
        'late_share': round(sum(gap > 1.5 * period for gap in gaps) / len(gaps), 4),
        'intervals_ms': [round(gap / 1e6, 2) for gap in gaps],
        'cpu_percent': round(100 * cpu / elapsed, 1),
        'pss_home_kib': home,
        'pss_session_kib': phone.pss_kib(app),
        'gfxinfo': [line.strip() for line in gfx.splitlines()
                    if re.match(r'\s*(Total frames|Janky|\d+th percentile)', line)],
        'before': before,
        'after': phone.conditions(),
    }
    phone.stop()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--serial', required=True)
    parser.add_argument('--rn', type=Path, required=True)
    parser.add_argument('--zx', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--starts', type=int, default=12)
    parser.add_argument('--sessions', type=int, default=2, help='sessions per app')
    parser.add_argument('--seconds', type=int, default=120)
    parser.add_argument('--start-button', default='360,176', help='tap position x,y')
    options = parser.parse_args()
    point = [int(part) for part in options.start_button.split(',')]
    apks = {'rn': options.rn, 'zx': options.zx}
    phone = Phone(options.serial)
    installed = phone.shell('pm list packages')
    for package, _ in APPS.values():
        if f'package:{package}\n' in installed + '\n':
            raise SystemExit(f'{package} is already installed')
    prop = lambda name: phone.shell(f'getprop {name}').strip()
    report = {
        'device': {'model': prop('ro.product.model'),
                   'android': prop('ro.build.version.release'),
                   'abi': prop('ro.product.cpu.abi')},
        'apk': {app: {'bytes': path.stat().st_size,
                      'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                for app, path in apks.items()},
    }
    timeout = phone.shell('settings get system screen_off_timeout').strip()
    try:
        phone.shell('settings put system screen_off_timeout 1800000')
        phone.shell('input keyevent KEYCODE_WAKEUP')
        for path in apks.values():
            phone.adb('install', '-r', str(path))
        # The first start after an installation prepares caches for both apps.
        for app in APPS:
            phone.start(app)
            time.sleep(4)
        report['conditions'] = phone.conditions()
        report['cold_start_ms'] = cold_starts(phone, options.starts)
        report['cold_start_summary'] = {
            app: summary(values) for app, values in report['cold_start_ms'].items()}
        report['sessions'] = {app: [] for app in APPS}
        for turn in range(options.sessions):
            for app in (list(APPS) if turn % 2 == 0 else list(APPS)[::-1]):
                report['sessions'][app].append(
                    session(phone, app, point, options.seconds))
    finally:
        for package, _ in APPS.values():
            phone.shell(f'pm uninstall {package}', check=False)
        phone.shell(f'settings put system screen_off_timeout {timeout}')
        phone.shell('input keyevent KEYCODE_HOME')
    options.output.write_text(json.dumps(report, indent=2) + '\n')
    for app in APPS:
        first = report['sessions'][app][0]
        print(app, report['cold_start_summary'][app], first['interval_ms'],
              first['late_share'], first['cpu_percent'], first['pss_session_kib'])


if __name__ == '__main__':
    main()
