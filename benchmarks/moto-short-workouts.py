"""Measure Results after two workouts in one start of Breeze on the Moto.

By default, skip steps near the end of the 7-Minute Workout. Use --three-minute
to play the entire 3-Minute Workout twice without skipping.

    python3 -B benchmarks/moto-short-workouts.py [--three-minute] OUTPUT_DIRECTORY

Run from Breeze. Each run installs build/breeze-short-workouts.apk, an offline
debug build of its own package, and removes it afterwards. It seeds 200 habits with
87,833 days and 10,000 tasks. Build it from android/ with frame timing. The edits
give it a package of its own, as the phone may hold another xyz.waozi.inbx:

    sed -e 's/xyz\\.waozi\\.inbx/xyz.waozi.inbz/g' \\
        -e 's/breeze-timing\\.apk/breeze-short-workouts.apk/g' build.sh |
    ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_EXECUTION=aot \\
    ZIRAN_ANDROID_SIGNING=debug ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbz \\
    ZIRAN_ANDROID_FRAME_TIMING=1 sh -s build
"""
import argparse
import fcntl
import json
from pathlib import Path
import runpy
import shlex
import time

PACKAGE = 'xyz.waozi.inbz'
APK = 'build/breeze-short-workouts.apk'
KEPT = dict(habits=200, days=87833, lists=100, tasks=10000, task_ids=10000)
GAP, SLACK, REST = 30, 700, 1000  # ms


def gap_work(start, end, spans):
    """Wall time inside logged work during a presentation gap, in ms.

    Runtime frames include the callbacks, tree and layout. Capture and GC can
    overlap them. Count the union once. Time outside these spans might include
    scheduling, storage or display waits and missing log entries.
    """
    intervals = sorted((max(start, s['start_ms']), min(end, s['end_ms'])) for s in spans
                       if s['phase'] in ('frame', 'capture', 'submit', 'collection')
                       or s['phase'].startswith('collection-'))
    covered, cursor = 0, start
    for lo, hi in intervals:
        if hi > max(cursor, lo):
            covered += hi - max(cursor, lo)
            cursor = hi
    return dict(logged_ms=round(covered, 1), outside_ms=round(end - start - covered, 1))


def opening(stamps, after, quiet, spans=None):
    """The gaps between displayed frames while Results opens, in ms.

    STAMPS are presentation times in ns and AFTER is a displayed frame during
    the final stretch of the workout. The guide moves until the workout ends,
    so the first second without a new frame marks the page at rest. Look at
    the preceding 700 ms. QUIET is the time since the last new frame.
    Count later presentations separately so idle work cannot disappear from
    the report or inflate the opening time.
    """
    times = sorted(stamps)
    gaps = [(a / 1e6, (b - a) / 1e6) for a, b in zip(times, times[1:]) if a >= after]
    rest = next((a for a, length in gaps if length >= REST), None)
    if rest is None and quiet >= REST:
        rest = times[-1] / 1e6
    if rest is None:
        raise ValueError('Results did not come to rest')
    slow = [(a, length) for a, length in gaps if rest - SLACK <= a < rest and length > GAP]
    result = dict(later_frames=sum(a >= rest for a, _ in gaps),
                  gaps_ms=[round(length, 1) for _, length in slow],
                  longest_ms=round(max((length for _, length in slow), default=0), 1),
                  total_ms=round(rest - slow[0][0], 1) if slow else 0)
    if spans is not None:
        # The trace uses AFTER as its origin. Keep a gap on exactly one side
        # of the same boundary as opening(), even if it straddles that point.
        playback = [length for a, length in gaps if a < rest - SLACK]
        result['playback'] = dict(intervals=len(playback), over_50_ms=sum(g > 50 for g in playback),
                                  longest_ms=round(max(playback), 1) if playback else None)
        result['gap_work'] = [gap_work(a - after / 1e6, a - after / 1e6 + length, spans)
                              for a, length in slow]
    return result


def idle_work(work_spans, log, last, quiet):
    """Logged runtime frames overlapping seconds 2–6 after the last presentation."""
    if quiet < 6000:
        return None
    spans = work_spans(log, last + 2_000_000_000, last + 6_000_000_000, last)
    frames = [s for s in spans if s['phase'] == 'frame']
    return dict(frames=len(frames), work_ms=round(sum(s['end_ms'] - s['start_ms'] for s in frames), 1))


def kept(habits, lists):
    """Count the seeded records, whichever version of Lists has stored them."""
    records = json.loads(json.loads(habits)['records'])
    lists = json.loads(lists)
    tasks = lists['tasks'] if lists['version'] == 2 else [t for l in lists['lists'] for t in l['tasks']]
    return dict(habits=len(records['habits']), days=len(records['days']), lists=len(lists['lists']),
                tasks=len(tasks), task_ids=len({t['id'] for t in tasks}))


class Frames:
    """Collects presentation times and notices when SurfaceFlinger forgot some."""

    def __init__(self, read):
        self.read, self.last, self.all, self.changed = read, set(), set(), time.monotonic()

    def update(self):
        current = self.read()
        if self.last and not self.last & current:
            raise ValueError('SurfaceFlinger history lost between latency snapshots')
        if current - self.all:
            self.changed = time.monotonic()
        self.last = current
        self.all |= current


def measure(probe, folder, three_minute):
    moto, adb, shell, tap = probe['moto'], probe['adb'], probe['shell'], probe['tap']
    habits, lists = 'files/ziran/habits/habits-v1.json', 'files/ziran/breeze-lists/local-guest'

    def read(path):
        return adb('exec-out', 'run-as', PACKAGE, 'cat', path)

    shell('wm dismiss-keyguard')
    moto['wake']()
    moto['launch'](11)
    tap(628, 650, 1)  # Skip the tour, then open Habits once to store them.
    tap(270, 1410, 5)
    data, days = moto['fixture'](read(habits), KEPT['habits'])
    moto['seed'](habits, data)
    shell(f'run-as {PACKAGE} mkdir -p files/ziran/breeze-lists')
    projects = [dict(id=f'p{i}', name=f'Project {i}', tasks=[
        dict(id=f't{i}-{j}', title=f'Task {j}', done=False, note='') for j in range(100)]) for i in range(100)]
    moto['seed'](lists, json.dumps(dict(version=1, lists=projects)).encode())
    if days != KEPT['days'] or kept(read(habits), read(lists)) != KEPT:
        raise RuntimeError('The fixture was not stored')
    moto['launch'](12)
    tap(450, 1410, 3)
    tap(270, 125, 3.4)
    if probe['card']() != 'sunsalutation':
        raise RuntimeError('Practice did not open')
    tap(450, 1400, 3)
    tap(627, 105, 3)  # Workout
    if three_minute:
        tap(656, 503, 3)  # Next workout card
    item = 'workout_short' if three_minute else 'workout_full'
    probe['capture'](folder, 'home')

    pid = shell(f'pidof {PACKAGE}')

    def memory():
        return probe['process_memory'](shell(f'run-as {PACKAGE} cat /proc/{pid}/status'))

    report = 'dumpsys SurfaceFlinger --latency ' + shlex.quote(moto['find_layer']())
    # Short-lived threads can exit between listing the directory and reading comm.
    threads = shell(f'for t in /proc/{pid}/task/*; do '
                    'if name=$(cat $t/comm 2>/dev/null); then echo $t $name; fi; done')
    thread = next(line.split()[0] for line in threads.splitlines() if line.endswith(' zx-runtime'))
    refresh = int(shell(report).splitlines()[0])
    result, saved = dict(item=item, refresh_ns=refresh, home_memory=memory(), openings=[]), {}
    for number in (1, 2):
        if probe['card']() != ('workout-short' if three_minute else 'workout'):
            raise RuntimeError(f'Expected the home card for {item}')
        tap(175, 1273, 0)
        before = shell(f'cat {thread}/schedstat').split()
        if three_minute:
            time.sleep(140)  # Record the last 40 s and the settled Results page.
        else:
            time.sleep(95)
            for _ in range(12):  # Skip to the last exercise.
                tap(503, 1314, .8)
        running_memory = memory()
        end = time.monotonic() + 56
        frames = Frames(lambda: moto['presented'](shell(report)))
        frames.update()
        after = max(frames.all)
        while time.monotonic() < end:
            frames.update()
            time.sleep(.3)
        quiet = (time.monotonic() - frames.changed) * 1000
        work = [int(b) - int(a) for a, b in zip(before, shell(f'cat {thread}/schedstat').split())]
        log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_UI_WORK:I', '*:S').decode()
        last = max(frames.all)
        spans = moto['work_spans'](log, after, last, after)
        idle = idle_work(moto['work_spans'], log, last, quiet)
        (folder / f'work{number}.json').write_text(json.dumps(dict(origin_ns=after, spans=spans)))
        probe['capture'](folder, f'results{number}')
        (folder / f'frames{number}.json').write_text(json.dumps(sorted(frames.all)))
        saved = probe['check_short_workout'](saved, item, expected_seconds=180 if three_minute else None)
        # Long waiting means that another app kept the phone busy.
        result['openings'].append(dict(opening(frames.all, after, quiet, spans), saved_workouts=len(saved),
                                       running_memory=running_memory, results_memory=memory(),
                                       idle_2_to_6s=idle,
                                       running_s=round(work[0] / 1e9, 2), waiting_s=round(work[1] / 1e9, 2)))
        print(json.dumps(result['openings'][-1]), flush=True)
        if number == 1:
            tap(531, 1258, 6)  # Done
            probe['capture'](folder, 'done')
    if shell(f'pidof {PACKAGE}') != pid:
        raise RuntimeError('Breeze restarted')
    result['memory'] = memory()
    result['kept'] = kept(read(habits), read(lists))
    (folder / 'result.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(dict(memory=result['memory'], kept=result['kept'])), flush=True)
    if result['kept'] != KEPT:
        raise RuntimeError('Habits or tasks were lost')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--three-minute', action='store_true', help='Play the 3-Minute preset in full')
    args = parser.parse_args()
    args.character = 0
    probe = runpy.run_path('benchmarks/moto-practice-touch.py', init_globals={'PRACTICE_APK': APK})
    # The helpers read the package from their own modules.
    probe['shell'].__globals__['PACKAGE'] = probe['run'].__globals__['package'] = PACKAGE
    with open(Path.home() / '.cache/harmony/moto.lock', 'a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        probe['run'](args, lambda folder: measure(probe, folder, args.three_minute))


if __name__ == '__main__':
    import sys
    sys.path.insert(0, 'benchmarks')
    main()
