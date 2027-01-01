"""Exercise real Breeze gestures in a new, offline Moto test profile.

Run from Breeze with a new output directory. Captures are local visual checks,
separate from the timed intervals. A swap or a ready fence cannot identify the
pose that actually appeared on the screen.
"""
import argparse
import fcntl
import hashlib
import json
from pathlib import Path
import re
import runpy
import shlex
import sqlite3
from statistics import median
import subprocess
import time

pixel = globals().get('PRACTICE_PIXEL', False)
moto = runpy.run_path('benchmarks/moto-habits.py', init_globals={'PRACTICE_PIXEL': pixel})
adb, shell, tap = moto['adb'], moto['shell'], moto['tap']
package = moto['PACKAGE']
apk = Path(globals().get('PRACTICE_APK', 'build/breeze-timing.apk'))


def capture(folder, name):
    moto['foreground']()
    frame = adb('exec-out', 'screencap', '-p')
    moto['foreground']()
    (folder / (name + '.png')).write_bytes(frame)


def card():
    paths = shell(f'run-as {package} find files/ziran/practice -type f').splitlines()
    path, = [p for p in paths if re.fullmatch(r'files/ziran/practice/[a-zA-Z0-9_.-]*home-cards-v1\.json', p)]
    return json.loads(adb('exec-out', 'run-as', package, 'cat', path))[0]


def check_short_workout(previous, item='workout_short', *, expected_seconds=None):
    """Check one new save after Results settles in a fresh offline guest run.

    Practice stores the 3-Minute Workout as workout_short and the 7-Minute Workout as
    workout_full, also when steps were skipped.
    """
    # Practice stores preferences in data.db and history in an account document.
    # See localPracticeScope in Practice and account_prefix in Ziran storage.
    scope = b'["breeze-device-user:breeze.guest","local:breeze"]'
    path = f'files/ziran/practice/account-{hashlib.sha256(scope).hexdigest()}-practice-sessions-v1.json'
    return short_workouts(adb('exec-out', 'run-as', package, 'cat', path), previous, item,
                          expected_seconds=expected_seconds)


def short_workouts(raw, previous, item='workout_short', *, expected_seconds=None):
    rows = json.loads(raw)['rows']
    if len(rows) != len(previous) + 1:
        raise ValueError('Expected exactly one new workout in the guest history')
    saved = {}
    for key, row in rows.items():
        if (row['collection'] != 'private.inbe.v1.sessions' or row['deleted_at'] != 0
                or not row['id'] or key != '$' + row['id']):
            raise ValueError('Invalid guest session row')
        session = json.loads(row['document'])
        # finishWorkout only saves a workout after a minute of active time.
        duration = session['details']['duration_seconds']
        if (session['id'] != row['id'] or session['activity'] != 6
                or session['details']['item'] != item
                or type(duration) is not int or duration < 60 or not session['started_at']):
            raise ValueError(f'Expected a completed {item}')
        if expected_seconds is not None and duration != expected_seconds:
            raise ValueError(f'Expected {expected_seconds} seconds for {item}, got {duration}')
        saved[row['id']] = session['started_at']
    if not previous.items() <= saved.items() or len(set(saved.values())) != len(saved):
        raise ValueError('A workout was replaced or saved twice')
    return saved


def merge_reports(before, reports):
    previous = moto['presented'](before)
    fences = {}
    for report in reports:
        current = moto['presented'](report)
        if not current or (previous and not previous.intersection(current)):
            raise ValueError('SurfaceFlinger history lost between latency snapshots')
        for stamp in current - previous:
            fences[stamp] = moto['surface_ready'](report, stamp)
        previous = current
    times = sorted(fences)
    return times, [fences[t] for t in times]


def yoga_draw(raw, after, size=None):
    # Match only the measured portrait runner, never the home banner.
    size = size or ('993x1076' if pixel else '664x790')
    return next((m for m in re.finditer(
        rf'^draw=(\d+) serial=\d+ size={re.escape(size)} meshes=[1-9]\d*', raw, re.M)
        if int(m[1]) > after), None)


def render_events(raw, lo, hi):
    """Match captures to their queue outcome and swaps to actual EGL display times."""
    queue, displays, stages = [], [], []
    for line in raw.splitlines():
        if line.startswith('capture='):
            match = re.fullmatch(r'capture=(\d+) queued=(\d+) (taken|dropped)=(\d+)', line)
            if match and lo <= int(match[4]) <= hi:
                queue.append([int(match[1]), int(match[2]), match[3], int(match[4])])
            match = re.fullmatch(r'capture=(\d+) swap=(\d+) display=(\d+)', line)
            if match and lo <= int(match[2]) <= hi and int(match[3]) > 0:
                displays.append(list(map(int, match.groups())))
        elif line.startswith('stage='):
            stamp = re.search(r' (?:at|end)=(\d+)(?: |$)', line)
            if stamp and lo <= int(stamp[1]) <= hi:
                stages.append(line)
    return dict(queue_ns=queue, displays_ns=displays, model_events=stages)


def process_memory(status):
    # VmHWM covers the process lifetime, including the tour and home screen.
    fields = dict(re.findall(r'^(VmHWM|VmRSS):[ \t]+(\d+) kB$', status, re.M))
    return dict(peak_rss_kib=int(fields['VmHWM']), rss_kib=int(fields['VmRSS']))


def runner_work(raw, start):
    """Keep early rebuilds even when they finish after the first pose draw."""
    spans = moto['work_spans'](raw, start, start + 3_000_000_000, start)
    early = [s for s in spans if 0 <= s['start_ms'] < 400
             and (s['phase'] == 'tree' or s['phase'].startswith('rebuild-'))]
    # Include only complete spans. Layout requests are nested in frames.
    # Logcat can lose records, so retain sample counts for each phase.
    groups = {}
    for span in spans:
        phase = span['phase']
        if phase != 'frame' and not phase.startswith('request-layout-'):
            continue
        begin, end = span['start_ms'], span['end_ms']
        if 400 <= begin <= end <= 3000:
            groups.setdefault(phase, []).append(end - begin)
    return dict(early=early, steady={key: dict(count=len(values), median_ms=round(median(values), 3))
                                    for key, values in groups.items()})


def probe(gesture, delay=None, instrumented=False):
    gesture = moto['physical_gesture'](gesture)
    moto['foreground']()
    pid = shell('pidof ' + package)
    if not pid.isdigit():
        raise RuntimeError('No test process')
    marker = moto['input_marker'](pid)
    report = 'dumpsys SurfaceFlinger --latency ' + shlex.quote(moto['find_layer']())
    # Include adb input startup and the gesture in the first ring budget.
    # At 58 fps a 1.65 s sleep after a swipe can already lose history.
    command = f'{report}; echo BEGIN; input {gesture}; sleep 1; {report}'
    if gesture.startswith('tap'):
        command += f'; echo BEGIN; sleep 1.2; {report}' * 2
    if instrumented:
        # The instrumentation process is already waiting in this test app.
        # The first snapshot must cover both taps for the short trials.
        command = (f'run-as {package} touch files/practice-go || exit 1; '
                   f'echo BEGIN; sleep {delay / 1000 + .8:.3f}; {report}')
        command += f'; echo BEGIN; sleep 1.2; {report}' * 2
    elif delay is not None:
        # Schedule the two input commands on one phone clock. Process
        # startup varies, so record actual tap separation from ZX_INPUT.
        selection = moto['physical_gesture']('tap 270 125')
        command = (f'stamp=$(date +%s%3N); input {selection} || exit 1; '
                   f'left=$((stamp + {delay} - $(date +%s%3N))); '
                   'if [ "$left" -gt 0 ]; then sleep "$(printf "%d.%03d" '
                   '$((left/1000)) $((left%1000)))"; fi; '
                   f'input {gesture} || exit 1; echo BEGIN; sleep .8; {report}')
        command += f'; echo BEGIN; sleep 1.2; {report}' * 2
    before, *reports = shell(command).split('BEGIN')
    after = reports[0]
    times, fences = merge_reports(before, reports)
    moto['foreground']()
    events = moto['input_events'](pid, marker)
    selection = None
    if delay is not None:
        selection, start = events
        events = [start]
        if not times or min(times) >= start['event_monotonic_bounds_ns'][0]:
            raise ValueError('No pre-Start presentation in ring')
    result = dict(gesture=gesture, refresh_ns=int(after.strip().splitlines()[0]), events=events,
                  presentation_ns=times, ready_ns=fences)
    if selection:
        if instrumented:
            result['source'] = 'PracticeTaps'
        result['target_ms'] = delay
        result['selection'] = selection
        a, b = selection['event_monotonic_bounds_ns']
        c, d = start['event_monotonic_bounds_ns']
        result['tap_interval_ms'] = [(c-b)/1e6, (d-a)/1e6]
    raw = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_THREE:I', 'ZX_FRAME:I',
              'ZX_SCROLL:I', 'ZX_PHASE:I', 'ZX_UI_WORK:I', 'ZX_MODEL:I', 'ZX_QUEUE:I',
              'ZX_DISPLAY:I', '*:S').decode()
    if times and gesture.startswith('swipe'):
        previous = max(moto['presented'](before), default=0)
        result['swipe_start'] = moto['swipe_start'](times, raw, after, previous)
        if len(events) == 1:
            result['release_motion'] = moto['release_motion'](events[0], raw)
    swaps = moto['frame_swaps'](raw)[1]
    bounds = events[-1]['event_monotonic_bounds_ns'] if events else None
    if bounds:
        # Keep the tab frame too. Dropping it makes a slow selection invisible
        # when the following Start reuses the banner's guide textures.
        window_start = selection['event_monotonic_bounds_ns'][0] if selection else bounds[0]
        window_end = bounds[1] + 3_300_000_000
        result.update(render_events(raw, window_start, window_end))
        result['shaders'] = [dict(mask=mask, start_ms=float(start), duration_ms=float(duration))
                             for mask, start, duration in re.findall(
                                 r'linked=(\w+) start_ms=([\d.]+) ms=([\d.]+)', raw)
                             if float(start) >= bounds[0] / 1e6]
        result['swaps_ns'] = [[start, end] for end, start in sorted(swaps.items())
                              if window_start <= end <= window_end]
        draw = yoga_draw(raw, bounds[1]) if gesture.startswith('tap') else None
        if draw:
            result['draw'] = draw[0]
            # Phase 14 covers drawing all regions, including the Three canvas.
            stamp = int(draw[1])
            result['draw_regions_ns'] = [[begin, end] for begin, end in
                (tuple(map(int, pair)) for pair in re.findall(
                    r'^ZX_PHASE\t14\t(\d+)\t(\d+)$', raw, re.M)) if begin <= stamp <= end]
            if not pixel:
                # Sample after the timed snapshots, before checking PID continuity.
                status = shell(f'run-as {package} cat /proc/{pid}/status')
                result['process_memory'] = process_memory(status)
            result['runner_work'] = runner_work(raw, bounds[1])
            result['ui_work'] = moto['work_spans'](raw, bounds[0], int(draw[1]), bounds[0])
            ends = [end for end, start in swaps.items() if start <= int(draw[1]) <= end]
            if len(ends) == 1:
                for _, swap, display in result['displays_ns']:
                    if swap == ends[0]:
                        result['draw_display_ms'] = [(display-t)/1e6 for t in reversed(bounds)]
                result['draw_swap_ms'] = [(ends[0] - t) / 1e6 for t in reversed(bounds)]
    if shell('pidof ' + package) != pid:
        raise RuntimeError('Practice process restarted mid-gesture')
    return result


def practice_settings(values):
    db = sqlite3.connect(':memory:')
    try:
        db.execute('CREATE TABLE app_state(instance TEXT NOT NULL,key TEXT NOT NULL,'
                   'kind INTEGER NOT NULL,value INTEGER NOT NULL,text TEXT,'
                   'PRIMARY KEY(instance,key)) WITHOUT ROWID')
        for name, value in values.items():
            key = json.dumps(['practice.scope:["","","breeze.guest"]', name], separators=(',', ':'))
            db.execute('INSERT INTO app_state VALUES(?,?,?,?,?)',
                       ('main', key, 1, 0, 'v:' + json.dumps(value)))
        db.commit()
        return db.serialize()
    finally:
        db.close()


def legacy_skin():
    # A fresh synthetic guest who used Lotus and selected seconds before the fix.
    appearance = {'active': 0, 'looks': [{'center': 1, 'color': 0xffb451, 'accent': 0xff476c}]}
    return practice_settings({'breathing_skins_v1': appearance})


def narration(folder, enabled, character):
    # One new installation per condition. No other practice music or server.
    shell(f'run-as {package} mkdir -p files/ziran/practice')
    moto['seed']('files/ziran/practice/data.db', practice_settings({
        'voice_narration_enabled': int(enabled), 'practice_music_mask': 0,
        'sun_character': character}))
    moto['wake']()
    shell(f'am start -W -n {package}/com.ziran.app.ZxActivity '
          '-a xyz.waozi.inbe.action.START_PRACTICE --ei practice_id 2 '
          '--es com.ziran.modules.OPEN breeze-launch')
    moto['foreground']()
    pid = shell('pidof ' + package)
    uid = shell('run-as ' + package + ' id -u')
    if not pid.isdigit() or not uid.isdigit():
        raise RuntimeError('Missing test process identity')
    observations = []
    started = time.monotonic()
    while time.monotonic() - started < 7:
        # Filter on the device before returning any playback metadata.
        audio = shell(f'dumpsys audio | grep -F "u/pid:{uid}/{pid} " || true')
        observations.append(dict(elapsed_ms=round((time.monotonic() - started) * 1000),
                                 states=re.findall(r'\bstate:(\w+)', audio)))
        time.sleep(.18)
    moto['foreground']()
    if shell('pidof ' + package) != pid:
        raise RuntimeError('Yoga process changed during narration')
    log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'AAudio:V', 'AAudioStream:V',
              'AudioTrack:V', 'ZX_THREE:I', '*:S').decode(errors='replace')
    draw = re.search(r'^draw=\d+ serial=\d+ size=\d+x\d+ meshes=[1-9]\d*', log, re.M)
    if not draw:
        raise RuntimeError('No populated Yoga frame during narration check')
    calls = [line[:180] for line in log.splitlines()
             if re.search(r'request(?:Start|Stop)|(?:start|stop)\(\)|openStream', line)]
    result = dict(enabled=enabled, character=character, draw=draw[0], observations=observations,
                  stream_calls=calls)
    (folder / 'narration.json').write_text(json.dumps(result, indent=2) + '\n')
    print('Narration', enabled, 'player states', sorted({state for row in observations
          for state in row['states']}), 'stream calls', len(calls), flush=True)
    capture(folder, 'guide')


def check_narration(root):
    # Silence alone is inconclusive. Require the positive control on the same
    # APK and check both figures, without treating player state as heard sound.
    expected = json.loads((root / 'touch/identity.json').read_text())
    for case in ('quiet', 'voice', 'alternate'):
        identity = json.loads((root / case / 'identity.json').read_text())
        if identity['apk_sha256'] != expected['apk_sha256']:
            raise RuntimeError('APK changed during narration comparison')
        sample = json.loads((root / case / 'narration.json').read_text())
        active = any('started' in row['states'] for row in sample['observations'])
        if active != (case != 'quiet'):
            raise RuntimeError('Unexpected Android playback state for ' + case)


def counter(folder, practice):
    shell(f'run-as {package} mkdir -p files/ziran/practice')
    moto['seed']('files/ziran/practice/data.db', legacy_skin())
    moto['wake']()
    shell(f'am start -W -n {package}/com.ziran.app.ZxActivity '
          f'-a xyz.waozi.inbe.action.START_PRACTICE --ei practice_id {practice} '
          '--es com.ziran.modules.OPEN breeze-launch')
    moto['foreground']()
    started = time.monotonic()
    for moment in range(3, 23):
        time.sleep(max(0, started + moment - time.monotonic()))
        capture(folder, f'breathing-{moment:02}')
    print('Captured counter for visual inspection', flush=True)


def astral(folder, start_y):
    from PIL import Image
    moto['wake']()
    moto['launch'](9)
    tap(628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    moto['foreground']()
    shell('input swipe 126 515 595 515 245')
    time.sleep(1)
    if card() != 'astral_projection':
        raise RuntimeError('Astral selection failed')
    capture(folder, 'banner')
    tap(190, start_y, 2)
    capture(folder, 'lessons')
    # Locate the wide filled Start button in the expanded first lesson.
    with Image.open(folder / 'lessons.png') as image:
        rgb = image.convert('RGB')
        # The selected card also has a teal outline. Only accept a solid
        # button-height region, ignoring isolated rows along that outline.
        rows = []
        for y in range(140, 1250, 2):
            line = [rgb.getpixel((x, y)) for x in range(110, 610, 5)]
            if sum(1 for r, g, b in line if r < 35 and g > 95 and b > 80 and g > b) > 70:
                if not rows or y - rows[-1][-1] > 2:
                    rows.append([])
                rows[-1].append(y)
        buttons = [part for part in rows if 40 <= part[-1] - part[0] <= 135]
    if len(buttons) != 1:
        raise RuntimeError('Could not identify the Astral Start button')
    tap(360, (buttons[0][0] + buttons[0][-1]) // 2, 3)
    capture(folder, 'scene')
    time.sleep(2)
    capture(folder, 'scene-later')
    print('Captured Astral lesson for visual inspection', flush=True)


def exercise(folder, start_y, trials, character):
    if character:
        shell(f'run-as {package} mkdir -p files/ziran/practice')
        moto['seed']('files/ziran/practice/data.db', practice_settings({'sun_character': character}))
    moto['wake']()
    moto['launch'](11)
    tap(628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    capture(folder, 'home')
    samples = {}

    def measure(label, gesture):
        sample = probe(gesture)
        samples[label] = sample
        (folder / 'touch.json').write_text(json.dumps(samples, indent=2) + '\n')
        capture(folder, label)
        event = sample['events'][-1] if sample['events'] else {}
        print(label, event.get('dispatch_ms'), sample.get('draw_swap_ms'), flush=True)

    for expected in ('meditation', 'patterns', 'astral_projection', 'whm'):
        measure(expected, 'swipe 595 515 126 515 245')
        if card() != expected:
            raise RuntimeError('Selection did not persist: ' + expected)
    tap(450, 125, 1)
    capture(folder, 'taichi')
    if card() != 'taichi':
        raise RuntimeError('Tai Chi selection failed')
    tap(190, start_y, 2)
    capture(folder, 'lessons-before')
    measure('lessons-after', 'swipe 500 890 500 395 245')
    moto['foreground']()
    shell('input keyevent 4')
    time.sleep(1)
    tap(270, 125, 2)
    capture(folder, 'yoga')
    if card() != 'sunsalutation':
        raise RuntimeError('Yoga selection failed')
    for trial in range(trials):
        if trial:
            shell('am force-stop ' + package)
            moto['launch'](8)
        key = f'start-{trial}'
        measure(key, f'tap 190 {start_y}')
        if 'draw' not in samples[key]:
            raise RuntimeError('No populated Yoga draw after Start')


def run(args, scenario=None):
    args.folder.mkdir(parents=True, exist_ok=False)
    info = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
    if (f"name='{package}'" not in info.splitlines()[0] or 'application-debuggable' not in info
            or 'android.permission.INTERNET' in info):
        raise RuntimeError('Expected offline disposable debug package')
    if shell('getprop ro.serialno') != moto['SERIAL'] or shell('pm list packages ' + package):
        raise RuntimeError('Expected the selected phone without the test package')
    identity = moto['build_identity'](apk)
    identity['requested_character'] = args.character
    identity['battery'] = shell('dumpsys battery | grep -E "level:|temperature:|USB powered:"')
    identity['thermal'] = shell('dumpsys thermalservice 2>/dev/null | head -10')
    (args.folder / 'identity.json').write_text(json.dumps(identity, indent=2) + '\n')
    if b'Success' not in adb('install', apk):
        raise RuntimeError('Install failed')
    try:
        path = shell('pm path ' + package).removeprefix('package:')
        if shell('sha256sum ' + shlex.quote(path)).split()[0] != identity['apk_sha256']:
            raise RuntimeError('Installed APK mismatch')
        if pixel and (scenario is None or getattr(args, 'yoga_controls', False)):
            # Android 13 otherwise puts a system prompt over the first Yoga
            # pose. This grant belongs only to the verified disposable APK.
            shell(f'pm grant {package} android.permission.POST_NOTIFICATIONS')
            identity['notification_permission'] = 'granted for this install'
            (args.folder / 'identity.json').write_text(json.dumps(identity, indent=2) + '\n')
        if scenario is not None:
            scenario(args.folder)
        elif args.narration:
            narration(args.folder, args.narration == 'on', args.character)
        elif args.astral:
            astral(args.folder, args.start_y)
        elif args.counter:
            counter(args.folder, 0 if args.counter == 'whm' else 3)
        else:
            exercise(args.folder, args.start_y, args.trials, args.character)
    finally:
        if b'Success' not in adb('uninstall', package) or shell('pm list packages ' + package):
            raise RuntimeError('Test package removal failed')
        print('Removed disposable package', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    scenario = parser.add_mutually_exclusive_group()
    scenario.add_argument('--yoga-check', action='store_true',
                          help='Time Start, then compare narration on/off in separate installs')
    scenario.add_argument('--narration', choices=['on', 'off'])
    parser.add_argument('--character', type=int, choices=[0, 1], default=0)
    scenario.add_argument('--astral', action='store_true')
    scenario.add_argument('--counter', choices=['whm', 'patterns'])
    parser.add_argument('--start-y', type=int, default=1260)
    parser.add_argument('--trials', type=int, default=3)
    options = parser.parse_args()
    with (Path.home()/'.cache/harmony/moto.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if options.yoga_check:
            root = options.folder
            root.mkdir(parents=True, exist_ok=False)
            for name, voice, character in [('touch', None, 0), ('quiet', 'off', 0),
                                           ('voice', 'on', 0), ('alternate', 'on', 1)]:
                run(argparse.Namespace(**{**vars(options), 'folder': root / name,
                                          'narration': voice, 'character': character}))
            check_narration(root)
            print('PASS Android playback activity with both guides and quiet control')
        else:
            run(options)
