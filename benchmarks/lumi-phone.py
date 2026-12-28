"""Run via harmony/harmony/scripts/android-test on the reserved Pixel 4a.

From Breeze, pass an offline timing APK and a new evidence directory. This
English portrait check needs normal motion, NumPy, Pillow and FFmpeg.
Use --stress for reverse navigation, background return and rapid taps.
Use --light on a dark Pixel to switch the disposable guest to light mode.
"""
import argparse
import json
import os
from pathlib import Path
import re
import runpy
import shlex
import subprocess
import time
import uuid

import numpy as np
from PIL import Image


def next_button(image):
    # Find the circular Next/Finish control in the Pixel's light or dark palette.
    r, g, b = image.transpose(2, 0, 1)
    mask = (r < 30) & (g > 100) & (g < 165) & (abs(g-b) < 28)
    mask |= (abs(r-169) < 8) & (abs(g-199) < 10) & (b > 245)
    mask |= (r < 70) & (g > 65) & (g < 130) & (b-g > 65)
    hits = mask[:, 900:918].sum(axis=1) > 12
    runs = np.flatnonzero(np.diff(np.r_[False, hits, False])).reshape(-1, 2)
    targets = [(a+b)//2 for a, b in runs if 62 <= b-a <= 135]
    if len(targets) != 1:
        raise ValueError(f'Expected one tour action, got {targets}')
    return int(targets[0])


def check_motion(a, b, box):
    x, y, w, h = box
    def honey(frame):
        r, g, blue = frame[y:y+h, x:x+w].transpose(2, 0, 1)
        return (r > 165) & (r-g > 24) & (g-blue > 32)
    left, right = honey(a), honey(b)
    area = w*h
    visible = min(left.sum(), right.sum())/area
    motion = (left ^ right).sum()/area
    print(box, 'honey', round(visible, 4), 'motion', round(motion, 4), flush=True)
    if visible < .024 or motion < .003:
        raise ValueError('Missing or stationary Lumi')


def mascot_box(step, y):
    # In the English tour the last card is one line shorter. The sprite
    # occupies the 72dp column outside the speech pointer, left of the card.
    return 35, y-(358 if step == 4 else 414), 195, 175


def check_pointer(image, top):
    # The wedge between Lumi and the panel shares the panel fill and has
    # an outline. Both edges are needed when the backdrop matches the fill.
    strip = image[top+63:top+107, 248]
    distance = abs(strip-image[top+85, 282]).max(axis=1)
    if distance[18:25].max() > 5 or min(distance[:12].max(), distance[-12:].max()) < 30:
        raise ValueError('Speech pointer missing beside Lumi')


def inspect_recording(folder):
    # Identify each card by its text and controls independently of Lumi.
    # Decode every encoded frame, including frames between ADB screenshots.
    refs = []
    for step in range(1, 5):
        with Image.open(folder/f'tour-{step}.png') as image:
            y = next_button(np.array(image.convert('RGB'), dtype=np.int16))
            ref = np.array(image.convert('RGB').resize((270, 585)), dtype=np.int16)
        bottom = y//4
        text = np.s_[bottom-49:bottom-17, 80:246, 1]
        button = np.s_[bottom-11:bottom+11, 224:246, :]
        top = mascot_box(step, y)[1]//4
        face = np.s_[top:top+44, 9:57, :]
        refs.append((ref, text, button, face))
    counts = [0]*4
    missing = []
    frames = 0
    with subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '2', '-i', folder/'lumi.mp4',
                           '-vf', 'scale=270:585,setpts=N', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24',
                           '-f', 'rawvideo', '-'], stdout=subprocess.PIPE) as proc:
        while data := proc.stdout.read(585*270*3):
            frame = np.frombuffer(data, dtype=np.uint8).reshape(585, 270, 3)
            frames += 1
            matches = [(np.mean(abs(frame[text]-ref[text])), i) for i, (ref, text, button, _) in enumerate(refs)
                       if np.mean(abs(frame[button]-ref[button])) < 24]
            if not matches or min(matches)[0] > 18:
                continue
            _, i = min(matches)
            counts[i] += 1
            r, g, b = frame[refs[i][3]].astype(np.int16).transpose(2, 0, 1)
            if np.mean((r > 155) & (r-g > 20) & (g-b > 28)) < .035:
                missing.append(frames)
        if proc.wait():
            raise RuntimeError('Recording failed to decode')
    report = dict(frames=frames, card_frames=counts, missing=missing)
    (folder/'frames.json').write_text(json.dumps(report))
    print(folder.name, frames, counts, 'missing', len(missing), flush=True)
    if min(counts) < 3 or missing:
        raise RuntimeError('Incomplete tour or missing Lumi in recording')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', type=Path)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--light', action='store_true')
    parser.add_argument('--stress', action='store_true')
    args = parser.parse_args()
    endpoint = os.environ['ANDROID_SERIAL']
    touch = runpy.run_path('benchmarks/moto-practice-touch.py', init_globals={
        'PRACTICE_PIXEL': True, 'PRACTICE_APK': args.apk})
    phone = touch['moto']
    adb, shell = phone['adb'], phone['shell']
    # The Practice driver otherwise resolves wireless ADB again. Use only
    # android-test's locked endpoint, retaining the physical ID check in run().
    adb.__globals__.update(ADB='adb', SERIAL=endpoint)
    if shell('getprop ro.product.device') != 'sunfish' or shell('getprop ro.serialno') != '09231JEC206210':
        raise RuntimeError('Expected the reserved Pixel 4a')
    phone['wake']()
    args.character = 0
    package = touch['package']

    def scenario(folder):
        def shot(label):
            touch['capture'](folder, label)
            with Image.open(folder/(label+'.png')) as frame:
                if frame.size != (1080, 2340):
                    raise RuntimeError('Expected portrait Pixel 4a')
                return np.array(frame.convert('RGB'), dtype=np.int16)

        def progress(step):
            state = json.loads(shell(f'run-as {package} cat files/ziran/breeze/guide'))
            if state['step'] != step-1 or state['done']:
                raise RuntimeError(f'Expected step {step}, got {state}')

        def tap(x, y):
            phone['foreground']()
            shell(f'input tap {x} {y}')
            time.sleep(.65)

        launch = f'am start -W -n {package}/com.ziran.app.ZxActivity'
        if args.light:
            # Change only the disposable guest through the Practice theme button.
            shell(launch)
            time.sleep(3)
            tap(942, 960)
            tap(832, 378)
            phone['seed']('files/ziran/breeze/guide', b'{"version":1,"step":0,"done":false}')

        def logs():
            return adb('logcat', '-d', '-v', 'raw', '--pid='+pid, 'ZX_FRAME:I',
                       'ZX_THREE:I', 'ZX_DISPLAY:I', '*:S').decode()
        def timing(label):
            draws = re.findall(r'^draw=(\d+) serial=\d+ size=(\d+x\d+) meshes=45$', logs(), re.M)
            if not draws:
                raise RuntimeError('No Lumi scene')
            size = '198x163' if label == 'tour' else '102x86'
            stamps = [int(t) for t, dims in draws if dims == size][-24:]
            if len(stamps) < 3:
                raise RuntimeError('No repeated Lumi draws')
            gaps = np.diff(stamps)/1e6
            stats = dict(size=size, frames=len(stamps), median_ms=float(np.median(gaps)),
                         p95_ms=float(np.percentile(gaps, 95)))
            print(label, stats, flush=True)
            (folder/(label+'-timing.json')).write_text(json.dumps(stats, indent=2))

        movie = '/data/local/tmp/lumi-'+uuid.uuid4().hex+'.mp4'
        recorder = subprocess.Popen(['adb', '-s', endpoint, 'shell',
            f'echo $$; exec screenrecord --time-limit 90 --bit-rate 6000000 {movie}'], stdout=subprocess.PIPE)
        record_pid = int(recorder.stdout.readline())
        try:
            shell(launch)
            time.sleep(3)
            pid = shell('pidof '+package)
            start = runpy.run_path('benchmarks/practice-startup.py')['sequence'](logs(), '393x455', 52)
            (folder/'startup.json').write_text(json.dumps(start, indent=2))
            print('startup', start['banner_swap_index'], start['first_display_ns'], flush=True)
            if not any(size == '198x163' and meshes == 45 for _, size, meshes in start['first_draws']):
                raise RuntimeError('Lumi absent at first swap')
            timing('tour')
            buttons = {}
            steps = [1, 2, 3, 4, 3, 2, 1] if args.stress else [1, 2, 3, 4]
            for index, step in enumerate(steps):
                name = ('back-' if index > 3 else 'tour-')+str(step)
                if index:
                    progress(step)
                a = shot(name)
                y = next_button(a)
                b = shot(name+'-motion')
                print(step, y, flush=True)
                box = mascot_box(step, y)
                if index == 0:
                    first_top = box[1]
                    if not 850 <= first_top <= 970:
                        raise RuntimeError('Expected a centered tour')
                    if args.light and a[first_top+60, 640].mean() < 160:
                        raise RuntimeError('Light theme was not applied')
                if abs(box[1]-first_top) > 4:
                    raise RuntimeError('Lumi moved between steps')
                check_pointer(a, box[1])
                check_motion(a, b, box)
                buttons[step] = y
                if index+1 < len(steps):
                    tap(945 if steps[index+1] > step else 357, y)
            if args.stress:
                shell('input keyevent HOME')
                time.sleep(.5)
                shell(launch)
                time.sleep(1)
                if shell('pidof '+package) != pid:
                    raise RuntimeError('Expected warm return')
                progress(1)
                shot('warm')
                shell('; '.join(f'input tap 945 {buttons[i]}' for i in (1, 2, 3)))
                time.sleep(.8)
                progress(4)
                shot('rapid')
            tap(945, buttons[4])
            shot('practice')
            def lumi_draws():
                return re.findall(r'^draw=(\d+) .* meshes=45$', logs(), re.M)

            last = lumi_draws()[-1]
            time.sleep(1)
            if lumi_draws()[-1] != last:
                raise RuntimeError('Lumi kept drawing over Practice')
            tap(135, 2100)
            privacy = shot('privacy')
            # The outlined Not now action sits above the filled opt-in.
            # Never tap the lower button, even on the offline test package.
            if abs(privacy[2040, 250]-privacy[1900, 250]).max() < 45:
                raise RuntimeError('Expected stacked agreement actions')
            tap(300, 1900)
            a = shot('chat')
            b = shot('chat-motion')
            check_motion(a, b, (24, 285, 145, 200))
            timing('chat')
        finally:
            if recorder.poll() is None:
                shell(f'kill -2 {record_pid}')
            recorder.wait(timeout=15)
            try:
                adb('pull', movie, folder/'lumi.mp4')
            finally:
                shell('rm -f '+movie)
        tap(360, 1890)
        shell('input text Hello; input keyevent ENTER')
        time.sleep(1)
        if 'mInputShown=true' in shell('dumpsys input_method | grep mInputShown'):
            shell('input keyevent BACK')
            time.sleep(.5)
        shot('conversation')
        tap(405, 2100)  # Habits is static. Practice has its own animated banner.
        time.sleep(2)
        report = 'dumpsys SurfaceFlinger --latency '+shlex.quote(phone['find_layer']())
        before = phone['presented'](shell(report))
        time.sleep(2)
        after = phone['presented'](shell(report))
        shot('idle')
        print('idle presentations', len(after-before))
        (folder/'idle.json').write_text(json.dumps(dict(habits_presentations=len(after-before),
                                                        practice_lumi_draws=0)))
        if not before or before != after or start['banner_swap_index'] != 0 or not start['first_display_ns']:
            raise RuntimeError('Practice startup or idle regression')

    touch['run'](args, scenario)
    inspect_recording(args.folder)


if __name__ == '__main__':
    main()
