"""Measure the direct Sun Salutation shortcut with the offline timing APK."""
import fcntl
import json
from pathlib import Path
import re
import runpy
import shlex
import subprocess
import time

moto = runpy.run_path('benchmarks/moto-habits.py')
adb, shell = moto['adb'], moto['shell']
package = moto['PACKAGE']
apk = Path('build/breeze-timing.apk')


def measure():
    shell(f'am start -W -n {package}/com.ziran.app.ZxActivity '
          '-a xyz.waozi.inbe.action.START_PRACTICE --ei practice_id 2 '
          '--es com.ziran.modules.OPEN breeze-launch')
    moto['foreground']()
    pid = shell('pidof ' + package)
    if not pid.isdigit():
        raise RuntimeError('Missing test process')
    for _ in range(20):
        time.sleep(.5)
        log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid,
                  'ZX_THREE:I', 'ZX_FRAME:I', 'ZX_UI_WORK:I', '*:S').decode()
        draw = re.search(r'^draw=(\d+) serial=\d+ size=\d+x\d+ meshes=[1-9]\d*', log, re.M)
        if draw:
            break
    if not draw:
        raise RuntimeError('No nonempty draw in shortcut process')
    swaps = moto['frame_swaps'](log)[1]
    stamp = int(draw[1])
    end, = [end for end, start in swaps.items() if start <= stamp <= end]
    times = sorted(t for t in swaps if t <= end)
    gaps = [(b-a)/1e6 for a, b in zip(times, times[1:])]
    links = []
    for mask, start, duration in re.findall(r'linked=(\w+) start_ms=([\d.]+) ms=([\d.]+)', log):
        links.append(dict(mask=mask, start_ms=float(start), duration_ms=float(duration),
                          swaps=sum(float(start) <= t/1e6 <= float(start)+float(duration) for t in times)))
    return dict(pid=pid, draw=draw[0], shader_workers=links, first_swap_ns=times[0],
                first_3d_frame_ns=[swaps[end], end], first_3d_ms=(end-times[0])/1e6,
                swap_gaps_ms=gaps, worst_gap_ms=max(gaps))


def run():
    info = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
    if (f"name='{package}'" not in info.splitlines()[0] or 'application-debuggable' not in info
            or 'android.permission.INTERNET' in info):
        raise RuntimeError('Expected offline disposable debug package')
    identity = moto['build_identity'](apk)
    if shell('getprop ro.serialno') != moto['SERIAL'] or shell('pm list packages ' + package):
        raise RuntimeError('Expected Moto without test package')
    if b'Success' not in adb('install', apk):
        raise RuntimeError('Install failed')
    try:
        path = shell('pm path ' + package).removeprefix('package:')
        if shell('sha256sum ' + shlex.quote(path)).split()[0] != identity['apk_sha256']:
            raise RuntimeError('Installed APK mismatch')
        moto['wake']()
        results = []
        for _ in range(3):
            results.append(measure())
            shell('am force-stop ' + package)
        print(json.dumps(dict(**identity, runs=results), indent=2))
    finally:
        if b'Success' not in adb('uninstall', package):
            raise RuntimeError('Test package removal failed')


if __name__ == '__main__':
    with (Path.home()/'.cache/harmony/moto.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        run()
