"""Collect offline Practice captures on one reserved physical phone from Breeze."""
import argparse
import fcntl
from pathlib import Path
import runpy
import time


def reserve(pixel):
    social = Path.home()/'.config/harmony/devices/social-mobile'
    lock = (social/'lock' if pixel else Path.home()/'.cache/harmony/moto.lock').open('a')
    fcntl.flock(lock, fcntl.LOCK_EX)
    if pixel:
        if (social/'manual-pause').exists():
            raise RuntimeError('Test Pixel manually paused')
        for name in ('manual-until', 'until'):
            deadline = social/name
            if deadline.exists():
                if int(deadline.read_text()) > time.time():
                    raise RuntimeError('Test Pixel reserved')
            elif name == 'until' and (social/'lease').exists() and (social/'lease').stat().st_size:
                raise RuntimeError('Test Pixel leased')
    return lock


def exercise(args):
    pixel = args.phone == 'pixel4a'
    bench = runpy.run_path('benchmarks/moto-banners.py', init_globals={
        'PRACTICE_PIXEL': pixel, 'PRACTICE_APK': args.apk})
    touch = bench['touch']
    moto = touch['moto']
    shell = moto['shell']
    if shell('getprop ro.serialno') != moto['SERIAL']:
        raise RuntimeError('Unexpected physical phone')
    moto['wake']()
    if 'showing=true' in shell('dumpsys window policy | grep showing='):
        raise RuntimeError('Unlock the selected phone before testing')
    size = '1080x2340' if pixel else '720x1560'
    if shell('wm size').split()[-1] != size:
        raise RuntimeError('Unexpected display size')
    root = args.folder
    root.mkdir(parents=True, exist_ok=False)

    def run(name, scenario=None, voice=None, character=0):
        options = argparse.Namespace(folder=root/name, character=character, narration=voice,
                                     astral=False, counter=None, trials=3, start_y=1260)
        touch['run'](options, scenario)

    if args.case in ('full', 'swipe'):
        toggle = (555, 252) if pixel else (562, 208)
        run(args.case, lambda path: bench['exercise'](path, toggle, args.case == 'swipe'))
    else:
        run('touch')
        run('quiet', voice='off')
        run('voice', voice='on')
        run('alternate', voice='on', character=1)
        touch['check_narration'](root)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phone', choices=['moto', 'pixel4a'])
    parser.add_argument('apk', type=Path)
    parser.add_argument('case', choices=['swipe', 'full', 'yoga'])
    parser.add_argument('folder', type=Path)
    options = parser.parse_args()
    with reserve(options.phone == 'pixel4a'):
        exercise(options)
