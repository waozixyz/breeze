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


def repeat(touch, folder, character, pixel):
    """Pause, resume, discard the unfinished session and start again in one PID."""
    from PIL import Image, ImageChops
    import json
    moto = touch['moto']
    shell, tap, package = moto['shell'], moto['tap'], touch['package']
    if character:
        shell(f'run-as {package} mkdir -p files/ziran/practice')
        moto['seed']('files/ziran/practice/data.db',
                     touch['practice_settings']({'sun_character': character}))
    moto['launch'](11)
    tap(628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    tap(270, 125, 2)
    pid = shell('pidof '+package)
    trials = {}

    def capture(label):
        touch['capture'](folder, label)
        with Image.open(folder/(label+'.png')) as image:
            return image.convert('RGB')

    for trial in range(2):
        if not pid.isdigit() or shell('pidof '+package) != pid or touch['card']() != 'sunsalutation':
            raise RuntimeError('Yoga selection or process changed')
        key = f'start-{trial}'
        sample = touch['probe']('tap 190 1260')
        if 'draw_swap_ms' not in sample:
            raise RuntimeError('No populated Yoga swap')
        trials[key] = sample
        (folder/'touch.json').write_text(json.dumps(trials)+'\n')
        capture(key)
        if trial:
            break
        pause = (360, 1207 if pixel else 1224)
        tap(*pause, .7)
        bar = (320, 500, 760, 551) if pixel else (190, 276, 530, 321)
        paused = capture('paused').crop(bar)
        time.sleep(1)
        held = capture('held').crop(bar)
        tap(*pause, 1)
        resumed = capture('resumed').crop(bar)
        if ImageChops.difference(paused, held).getbbox() or not ImageChops.difference(held, resumed).getbbox():
            raise RuntimeError('Breath bar did not hold and resume')
        tap(66, 170 if pixel else 128, 1)
        dialog = capture('exit')
        # Check the destructive action's colored fill before tapping. It is
        # shown only before a completed round, when no save option is present.
        scale = 1.5 if pixel else 1
        def red(x, y):
            r, g, b = dialog.getpixel((round(x*scale), round(y*scale)))
            return r > 130 and r > g+40 and r > b+30
        points = [(x, y) for y in range(750, 960, 2) for x in range(60, 360, 2) if red(x, y)]
        if not 1000 < len(points) < 8000:
            raise RuntimeError('Exit action not located')
        xs, ys = zip(*points)
        if max(xs)-min(xs) > 295 or max(ys)-min(ys) > 120:
            raise RuntimeError('Unexpected exit bounds')
        tap((min(xs)+max(xs))//2, (min(ys)+max(ys))//2, 2)
        capture('returned')
    if shell('pidof '+package) != pid:
        raise RuntimeError('Yoga process changed on repeat')
    print('PASS pause, resume, discard and repeat with guide', character, flush=True)


def timed_dwell(touch, folder, character, delay):
    import hashlib
    import shlex
    import subprocess
    helper = 'xyz.waozi.practicetaps'
    apk = Path('build/practice-taps.apk')
    info = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
    shell, adb = touch['shell'], touch['adb']
    if (f"name='{helper}'" not in info.splitlines()[0] or 'android.permission.INTERNET' in info
            or shell('pm list packages ' + helper)):
        raise RuntimeError('Expected a fresh offline PracticeTaps fixture')
    if b'Success' not in adb('install', '-t', apk):
        raise RuntimeError('PracticeTaps installation failed')
    try:
        path = shell('pm path ' + helper).removeprefix('package:')
        if shell('sha256sum ' + shlex.quote(path)).split()[0] != hashlib.sha256(apk.read_bytes()).hexdigest():
            raise RuntimeError('PracticeTaps APK mismatch')
        dwell(touch, folder, character, delay, helper)
    finally:
        if b'Success' not in adb('uninstall', helper) or shell('pm list packages ' + helper):
            raise RuntimeError('PracticeTaps removal failed')
        print('Removed test instrumentation', flush=True)


def dwell(touch, folder, character, delay, helper=None):
    import json
    moto = touch['moto']
    shell, package = moto['shell'], touch['package']
    if character:
        shell(f'run-as {package} mkdir -p files/ziran/practice')
        moto['seed']('files/ziran/practice/data.db',
                     touch['practice_settings']({'sun_character': character}))
    if helper:
        result = shell(f'am instrument -e delay {delay} {helper}/.PracticeTaps')
        if result:
            raise RuntimeError(result)
        time.sleep(11)
        moto['foreground']()
    else:
        moto['launch'](11)
    moto['tap'](628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    sample = touch['probe']('tap 190 1260', delay, instrumented=bool(helper))
    (folder/'touch.json').write_text(json.dumps(sample)+'\n')
    touch['capture'](folder, 'started')
    if 'draw_swap_ms' not in sample or touch['card']() != 'sunsalutation':
        raise RuntimeError('No populated Yoga runner or wrong selection')
    print('guide', character, 'target', delay, 'measured', sample['tap_interval_ms'],
          'swap', sample['draw_swap_ms'], flush=True)


def lifecycle(touch, folder, pixel, immediate):
    """Leave via Home and restore through the launcher. Capture only our activity."""
    import json
    moto = touch['moto']
    shell, package = moto['shell'], touch['package']
    moto['launch'](11)
    moto['tap'](628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    pid = shell('pidof '+package)
    if not pid.isdigit():
        raise RuntimeError('Test process missing')
    moto['tap'](270, 125, 1)
    if touch['card']() != 'sunsalutation':
        raise RuntimeError('Wrong card')
    moto['foreground']()
    start = 'input '+moto['physical_gesture']('tap 190 1260')
    if immediate:
        shell(start+' && input keyevent 3')
    else:
        shell(start+' && input keyevent 4')
        time.sleep(2)
        touch['capture'](folder, 'early-back')
        shell('input keyevent 4')
        time.sleep(1)
        touch['capture'](folder, 'cancel')
        result = shell(f'am send-trim-memory {package} RUNNING_LOW')
        if result:
            raise RuntimeError(result)
        time.sleep(1)
        touch['capture'](folder, 'low')
        shell('input keyevent 3')
    time.sleep(2)

    def pinned():
        # API 28 reports the mode on the enclosing stack. Newer versions
        # also list the mode on the task itself. Store no other task details.
        mode = False
        for line in shell(f'dumpsys activity activities | grep -E "Stack #|RootTask #|{package}"').splitlines():
            if 'Stack #' in line or 'RootTask #' in line:
                mode = 'mode=pinned' in line or 'mWindowingMode=pinned' in line
            if package in line and (mode or 'mode=pinned' in line):
                return True
        return False

    before = pinned()
    moto['launch'](3)
    after = pinned()
    if shell('pidof '+package) != pid:
        raise RuntimeError('Test process changed during restore')
    touch['capture'](folder, 'restored')
    moto['tap'](360, 1207 if pixel else 1224, 1)
    touch['capture'](folder, 'after-pause')
    result = dict(immediate=immediate, pinned_on_home=before, pinned_on_return=after,
                  same_process=shell('pidof '+package) == pid)
    print(result, flush=True)
    (folder/'lifecycle.json').write_text(json.dumps(result)+'\n')
    if after or not result['same_process']:
        raise RuntimeError('Did not restore the original fullscreen activity')


def exercise(args):
    pixel = args.phone == 'pixel4a'
    bench = runpy.run_path('benchmarks/moto-banners.py', init_globals={
        'PRACTICE_PIXEL': pixel, 'PRACTICE_APK': args.apk})
    touch = bench['touch']
    moto = touch['moto']
    shell = moto['shell']
    root = args.folder
    root.mkdir(parents=True, exist_ok=False)

    def run(name, scenario=None, voice=None, character=0):
        options = argparse.Namespace(folder=root/name, character=character, narration=voice,
                                     astral=False, counter=None, trials=3, start_y=1260,
                                     yoga_controls=args.case in ('repeat', 'dwell', 'timed', 'lifecycle'))
        # Let other suites take the phone between isolated installations.
        with reserve(pixel):
            if shell('getprop ro.serialno') != moto['SERIAL']:
                raise RuntimeError('Unexpected physical phone')
            moto['wake']()
            if 'showing=true' in shell('dumpsys window policy | grep showing='):
                raise RuntimeError('Unlock the selected phone before testing')
            size = '1080x2340' if pixel else '720x1560'
            if shell('wm size').split()[-1] != size:
                raise RuntimeError('Unexpected display size')
            touch['run'](options, scenario)

    if args.case == 'lifecycle':
        run('trim', lambda folder: lifecycle(touch, folder, pixel, False))
        run('immediate', lambda folder: lifecycle(touch, folder, pixel, True))
    elif args.case in ('dwell', 'timed'):
        scenario = timed_dwell if args.case == 'timed' else dwell
        for delay in (0, 249, 251, 2000):
            for guide in (0, 1):
                run(f'guide-{guide}-{delay}', lambda path: scenario(
                    touch, path, guide, delay), character=guide)
    elif args.case == 'repeat':
        for guide in [0, 1]:
            run(f'guide-{guide}', lambda path: repeat(touch, path, guide, pixel), character=guide)
    elif args.case in ('full', 'swipe'):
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
    parser.add_argument('case', choices=['swipe', 'full', 'yoga', 'repeat', 'dwell', 'timed', 'lifecycle'])
    parser.add_argument('folder', type=Path)
    exercise(parser.parse_args())
