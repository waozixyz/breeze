"""Passive Moto evidence only: never launch, tap, reset counters or alter data."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time

PACKAGE = 'xyz.waozi.inbe.debug'


def frame_summary(value):
    patterns = {
        'frames_rendered': r'Total frames rendered: (\d+)',
        'janky_frames': r'Janky frames: (\d+)',
        'p50_ms': r'50th percentile: (\d+)ms',
        'p90_ms': r'90th percentile: (\d+)ms',
        'p95_ms': r'95th percentile: (\d+)ms',
        'p99_ms': r'99th percentile: (\d+)ms',
        'missed_vsync': r'Number Missed Vsync: (\d+)',
        'high_input_latency': r'Number High input latency: (\d+)',
        'slow_ui_thread': r'Number Slow UI thread: (\d+)',
        'slow_bitmap_uploads': r'Number Slow bitmap uploads: (\d+)',
        'slow_issue_draw_commands': r'Number Slow issue draw commands: (\d+)',
        'deadline_missed': r'Number Frame deadline missed: (\d+)',
        'stats_since_ns': r'Stats since: (\d+)ns',
    }
    return {key: int(match[1]) if (match := re.search(pattern, value)) else None
            for key, pattern in patterns.items()}


def service_summary(value):
    return {'active_service_count': len(re.findall(r'\* ServiceRecord\{', value))}


def activity_summary(value):
    blocks = re.split(r'(?=^\s*\* Hist #)', value, flags=re.M)[1:]
    states, pip = set(), set()
    for block in blocks:
        if not re.match(r'\s*\* Hist #[^\n]*' + re.escape(PACKAGE) + r'/', block):
            continue
        states.update(re.findall(r'\bstate=([A-Z_]+)', block))
        pip.update(re.findall(r'mLastReportedPictureInPictureMode=(true|false)', block))
    return {'foreground_resumed': bool(re.search(
        r'mResumedActivity:[^\n]*' + re.escape(PACKAGE) + r'/', value)),
        'activity_states': sorted(states), 'reported_system_pip': sorted(pip)}


def battery_summary(value):
    def number(label):
        match = re.search(r'^\s*' + label + r': (\d+)', value, re.M)
        return int(match[1]) if match else None
    return {'level_percent': number('level'),
            'temperature_tenths_c': number('temperature'),
            'usb_powered': bool(re.search(r'USB powered: true', value))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--phase', choices=('baseline', 'current'), required=True)
    parser.add_argument('--expect-code', type=int, required=True)
    parser.add_argument('--physical-serial', required=True,
                        help='physical_serial returned by fresh Harmony devices registry')
    args = parser.parse_args()
    serial = os.environ.get('ANDROID_SERIAL')
    if not serial:
        parser.error('ANDROID_SERIAL must be the registry-resolved Moto endpoint')

    def adb(*command):
        return subprocess.check_output(['adb', '-s', serial, 'shell', *command],
                                       text=True, timeout=30)

    if adb('getprop', 'ro.serialno').strip() != args.physical_serial:
        raise RuntimeError('device physical identity does not match registry')
    model = adb('getprop', 'ro.product.model').strip()
    if model.casefold() != 'moto e6 play':
        raise RuntimeError('registry endpoint is not the expected Moto e6 play')
    info = adb('dumpsys', 'package', PACKAGE)
    if int(re.search(r'versionCode=(\d+)', info)[1]) != args.expect_code:
        raise RuntimeError('installed version differs from expected code')
    if args.phase == 'baseline' and args.expect_code != 207:
        raise RuntimeError('baseline requires existing code207')
    result = {'phase': args.phase, 'model': model, 'physical_identity_verified': True,
              'package': PACKAGE, 'version_code': args.expect_code,
              'collected_at_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'method': 'passive, no counter reset, app input or lifecycle transition',
              'matched_baseline': False,
              'frame_timing': {'interpretation': 'Cumulative View counters may exclude native SurfaceView presentation; not a matched workload'},
              'lifecycle': {'end_cancel_tested': False,
                            'reason': 'preserve existing live session and persistent data'},
              'samples': []}
    for sample in range(2):
        if sample:
            time.sleep(10)
        result['samples'].append({
            'frames': frame_summary(adb('dumpsys', 'gfxinfo', PACKAGE, 'framestats')),
            'services': service_summary(adb('dumpsys', 'activity', 'services', PACKAGE)),
            'battery': battery_summary(adb('dumpsys', 'battery')),
            'activity': activity_summary(adb('dumpsys', 'activity', 'activities')),
            'monotonic_seconds': time.monotonic(),
        })
    result['sample_interval_seconds'] = (result['samples'][1]['monotonic_seconds']
                                         - result['samples'][0]['monotonic_seconds'])
    paths = adb('pm', 'path', PACKAGE).strip().splitlines()
    if len(paths) != 1 or not paths[0].startswith('package:'):
        raise RuntimeError('expected one installed base APK')
    digest = adb('sha256sum', paths[0].removeprefix('package:')).split()[0]
    if not re.fullmatch(r'[0-9a-f]{64}', digest):
        raise RuntimeError('invalid installed APK fingerprint')
    result['installed_apk_sha256'] = digest
    result['collector_sha256'] = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    out = Path(__file__).with_name('moto-practice-' + args.phase + '.json')
    out.write_text(json.dumps(result, indent=2) + '\n')
    print(f'{out.name}: code{args.expect_code}; passive evidence, no matched workload or End claim')


if __name__ == '__main__':
    main()
