"""Passive Moto evidence only: never launch, tap, reset counters or alter data."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--phase', choices=('baseline', 'current'), required=True)
parser.add_argument('--expect-code', type=int, required=True)
args = parser.parse_args()
serial = 'ZE2223BQZT'
package = 'xyz.waozi.inbe.debug'

def adb(*command):
    return subprocess.check_output(['adb', '-s', serial, 'shell', *command],
                                   text=True, timeout=30)

assert adb('getprop', 'ro.serialno').strip() == serial
info = adb('dumpsys', 'package', package)
assert int(re.search(r'versionCode=(\d+)', info)[1]) == args.expect_code
if args.phase == 'baseline':
    assert args.expect_code == 207
result = {'phase': args.phase, 'serial': serial, 'package': package,
          'version_code': args.expect_code,
          'collected_at_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'method': 'passive, no frame counter reset, no app input or lifecycle transition',
          'matched_baseline': False,
          'frame_timing': {'interpretation': 'Android View counters may exclude native SurfaceView presentation; cumulative data is not a matched workload'},
          'lifecycle': {'end_cancel_tested': False, 'reason': 'existing live session and persistent data must be preserved'},
          'samples': []}
for sample in range(2):
    if sample:
        time.sleep(10)
    values = {}
    for name, command in {
        'gfxinfo': ('dumpsys', 'gfxinfo', package, 'framestats'),
        'services': ('dumpsys', 'activity', 'services', package),
        'battery': ('dumpsys', 'battery'),
        'activity': ('dumpsys', 'activity', 'activities'),
    }.items():
        value = adb(*command)
        if name == 'activity':
            # Keep state lines for the target only; no unrelated app contents.
            value = '\n'.join(line for line in value.splitlines()
                              if package in line or 'mLastReportedPictureInPictureMode' in line)
        values[name] = value
    values['monotonic_seconds'] = time.monotonic()
    result['samples'].append(values)
path = adb('pm', 'path', package).strip().removeprefix('package:')
result['installed_apk_path'] = path
digest = subprocess.run(['adb', '-s', serial, 'shell', 'sha256sum', path],
                        capture_output=True, text=True, timeout=30)
result['installed_apk_sha256_output'] = digest.stdout.strip()
result['installed_apk_sha256_exit'] = digest.returncode
result['collector_sha256'] = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
out = Path(__file__).with_name('moto-practice-' + args.phase + '.json')
out.write_text(json.dumps(result, indent=2) + '\n')
print(f'{out.name}: code{args.expect_code}; passive evidence only, no matched workload or End claim')
