"""Inspect the first Android swap, distinguishing the banner from the Lumi guide.

Run from Breeze with the offline dual-ABI timing build and an unused directory.
The screenshots are for visual review. They are not used as a swap timestamp.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy
import time


def sequence(raw, size, meshes=None):
    swaps = [(int(a), int(b)) for a, b in re.findall(
        r'^ZX_FRAME\t(\d+)\t(\d+)\t1$', raw, re.M)]
    draws = [(int(at), dims, int(count)) for at, dims, count in re.findall(
        r'^draw=(\d+) serial=\d+ size=(\d+x\d+) meshes=(\d+)$', raw, re.M) if int(count)]
    # Carousel neighbours may use exactly the same viewport as the selection.
    wanted = [d for d in draws if d[1] == size and (meshes is None or d[2] == meshes)]
    if not swaps:
        raise ValueError('No window swap captured')
    first = next((i for i, (begin, end) in enumerate(swaps)
                  if any(begin <= at <= end for at, _, _ in wanted)), None)
    displays = {}
    for swap, at in re.findall(r'^capture=\d+ swap=(\d+) display=(\d+)$', raw, re.M):
        if int(at) > 0:
            displays.setdefault(int(swap), set()).add(int(at))

    def display(index):
        if index is None:
            return None
        times = displays.get(swaps[index][1], set())
        return next(iter(times)) if len(times) == 1 else None

    first_at, banner_at = display(0), display(first)
    first_draws = [d for d in draws if swaps[0][0] <= d[0] <= swaps[0][1]]
    banner = next((d for d in wanted if first is not None
                   and swaps[first][0] <= d[0] <= swaps[first][1]), None)
    return dict(banner_swap_index=first, first_swap_ns=swaps[0][1],
                first_draws=first_draws, banner_draw=banner,
                first_display_ns=first_at, banner_display_ns=banner_at,
                banner_display_delay_ms=(banner_at - first_at) / 1e6
                if first_at and banner_at else None,
                banner_delay_ms=None if first is None else (swaps[first][1] - swaps[0][1])/1e6,
                swaps=swaps[:(first or 0)+3], draws=draws[:12])


def observe(touch, folder, case, pixel):
    moto, package = touch['moto'], touch['package']
    shell = moto['shell']
    if case != 'first-run':
        shell(f'run-as {package} mkdir -p files/ziran/breeze files/ziran/practice')
        moto['seed']('files/ziran/breeze/guide', b'{"version":1,"step":3,"done":true}')
    if case == 'patterns':
        # The production guest scope and the same card document as launch-state.py.
        scope = 'practice.scope:["","","breeze.guest"]'
        key = hashlib.sha256(json.dumps([scope, 'home'], separators=(',', ':')).encode()).hexdigest()
        moto['seed'](f'files/ziran/practice/account-{key}-home-cards-v1.json',
                     b'["patterns","patterns","sunsalutation","taichi","workout"]')
    extra = ' --es com.ziran.modules.OPEN habits' if case == 'habits' else ''
    launch = shell(f'am start -W -n {package}/com.ziran.app.ZxActivity' + extra)
    pid = shell('pidof ' + package)
    if not pid.isdigit():
        raise RuntimeError('Missing test process')
    started = time.monotonic()
    touch['capture'](folder, 'early')
    for index in range(4):
        touch['capture'](folder, 'sample-' + str(index))
    time.sleep(max(0, 6 - (time.monotonic() - started)))
    touch['capture'](folder, 'settled')
    if shell('pidof ' + package) != pid:
        raise RuntimeError('Process changed during startup')
    raw = moto['adb']('logcat', '-d', '-v', 'raw', '--pid='+pid, 'ZX_FRAME:I', 'ZX_THREE:I',
                      'ZX_DISPLAY:I', 'ZX_MODEL:I', 'ZX_QUEUE:I', 'ZXStartup:I', '*:S').decode()
    expected = {'first-run': 52, 'patterns': 30}.get(case)
    result = sequence(raw, '393x455' if pixel else '411x515', expected)
    result['am_ms'] = dict(re.findall(r'^(TotalTime|WaitTime): (\d+)', launch, re.M))
    (folder/'sequence.json').write_text(json.dumps(result, indent=2)+'\n')
    filtered = [line for line in raw.splitlines() if ' phase_ms=' in line or line.startswith(
        ('stage=', 'capture=', 'supported=', 'ZX_THREE linked=', 'first presented viewport'))]
    (folder/'stages.log').write_text('\n'.join(filtered)+'\n')
    print(case, result['am_ms'], 'banner swap index', result['banner_swap_index'],
          'swap delay ms', result['banner_delay_ms'],
          'display delay ms', result['banner_display_delay_ms'], flush=True)
    return result['banner_swap_index']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phone', choices=['moto', 'pixel4a'])
    parser.add_argument('apk', type=Path)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--case', choices=['first-run', 'patterns', 'habits'])
    args = parser.parse_args()
    pixel = args.phone == 'pixel4a'
    reserve = runpy.run_path('benchmarks/practice-phones.py')['reserve']
    touch = runpy.run_path('benchmarks/moto-practice-touch.py', init_globals={
        'PRACTICE_PIXEL': pixel, 'PRACTICE_APK': args.apk})
    moto = touch['moto']
    failures = []
    for case in ([args.case] if args.case else ['first-run', 'patterns', 'habits']):
        options = argparse.Namespace(folder=args.folder/case, character=0)
        with reserve(pixel):
            shell = moto['shell']
            if shell('getprop ro.serialno') != moto['SERIAL']:
                raise RuntimeError('Unexpected device')
            moto['wake']()
            if 'showing=true' in shell('dumpsys window policy | grep showing='):
                raise RuntimeError('Test phone locked')
            result = []
            touch['run'](options, lambda folder: result.append(observe(touch, folder, case, pixel)))
            if (case == 'habits' and result != [None]) or (case != 'habits' and result != [0]):
                failures.append(case)
    if failures:
        raise SystemExit('Unexpected startup canvas sequence for: ' + ', '.join(failures))


if __name__ == '__main__':
    main()
