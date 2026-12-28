"""Measure the offline Practice carousel on the USB Moto, under moto.lock."""
import argparse
from contextlib import closing
import fcntl
import json
import math
from pathlib import Path
import re
import runpy
import shlex
import sqlite3
from tempfile import TemporaryDirectory
import time

practice = runpy.run_path('benchmarks/moto-practice.py')
touch = runpy.run_path('benchmarks/moto-practice-touch.py', init_globals={
    key: globals()[key] for key in ('PRACTICE_PIXEL', 'PRACTICE_APK') if key in globals()})
moto = touch['moto']
adb, shell, package = touch['adb'], touch['shell'], touch['package']
CATEGORIES = (('whm', 'meditation', 'patterns', 'astral_projection'),
              ('sunsalutation',), ('taichi',), ('workout', 'workout-short', 'workout-custom'))
SWIPE = 'swipe 595 515 126 515 245'


def distribution(values):
    values = sorted(values)
    if not values:
        return {'n': 0}
    return dict(n=len(values), **{key: round(values[math.ceil(len(values)*q)-1]/1e6, 3)
                                 for key, q in [('p50_ms', .5), ('p95_ms', .95), ('worst_ms', 1)]})


def summary(sample):
    lo, hi = sample['window_ns']
    frames = [t for t in sample['presentation_ns'] if lo <= t <= hi]
    gaps = [b-a for a, b in zip(frames, frames[1:])]
    jank = sum(2*g > 3*sample['refresh_ns'] for g in gaps)
    result = dict(presentations=len(frames), intervals=distribution(gaps), jank=jank,
                  jank_pct=round(100*jank/len(gaps), 2) if gaps else None,
                  render_swap=distribution([b-a for a, b in sample['swaps_ns'] if lo <= a <= b <= hi]))
    if 'gesture' in sample:
        event = sample['event']
        result['dispatch_ms'] = event['dispatch_ms']
        result['input_to_swap_ms'] = event['input_to_swap_bounds_ms']
        if event['first_swap_ns'] and any(t > event['first_swap_ns'] for t in sample['presentation_ns']):
            result['input_to_next_present_after_swap_ms'] = moto['present_bounds'](sample['presentation_ns'], event)
        result['longest_silence_ms'] = round(max(b-a for a, b in zip([lo]+frames, frames+[hi]))/1e6, 3)
        if sample['gesture'].startswith('swipe'):
            first = next((t for t, ready in zip(sample['presentation_ns'], sample['ready_ns'])
                          if ready is not None and lo <= ready <= t <= hi), None)
            result['down_to_fresh_present_ms'] = round((first-lo)/1e6, 3) if first else None
    return result


def measure(pid, gesture=None):
    if gesture:
        gesture = moto['physical_gesture'](gesture)
    moto['foreground']()
    marker = moto['input_marker'](pid) if gesture else None
    report = 'dumpsys SurfaceFlinger --latency ' + shlex.quote(moto['find_layer']())
    # Keep overlapping snapshots even at full refresh. Android's input command
    # starts a VM, so the first snapshot follows the gesture immediately.
    steps = ['input '+gesture, 'sleep 1', 'sleep 1'] if gesture else ['sleep 1']*3
    command = report + ''.join('; echo BEGIN; '+s+'; '+report for s in steps)
    start = time.monotonic()
    before, *reports = shell(command).split('BEGIN')
    elapsed = time.monotonic()-start
    if not moto['presented'](before):
        raise RuntimeError('Missing starting presentation history')
    times, ready = touch['merge_reports'](before, reports)
    refresh, = {int(r.split()[0]) for r in [before]+reports}
    previous = max(moto['presented'](before))
    raw = adb('logcat', '-d', '-v', 'raw', '--pid='+pid, 'ZX_FRAME:I', 'ZX_SCROLL:I', 'ZX_PHASE:I', 'ZX_THREE:I', 'ZX_UI_WORK:I',
              'ZX_MODEL:I', 'ZX_QUEUE:I', 'ZX_DISPLAY:I', '*:S').decode()
    swaps = moto['frame_swaps'](raw)[1]
    if times and (not swaps or min(swaps) > times[0]):
        raise RuntimeError('Frame timing missing or truncated')
    sample = dict(refresh_ns=refresh, presentation_ns=times, ready_ns=ready,
                  snapshot_elapsed_s=round(elapsed, 3))
    # For idle render costs use only frames within the observed present span.
    lo, hi = (times[0], times[-1]) if times else (previous, previous)
    if gesture:
        event, = moto['input_events'](pid, marker)
        lo = event['event_monotonic_bounds_ns'][1]
        hi = lo + 500_000_000
        if gesture.startswith('swipe'):
            down, up = [(g, a, int(t)) for g, a, t in re.findall(r'^ZX_TOUCH\s+(\d+)\s+([01])\s+(\d+)$', raw, re.M)
                        if int(t) > previous]
            if down[0] != up[0] or (down[1], up[1]) != ('0', '1') or down[2] >= up[2]:
                raise RuntimeError('Unmatched swipe')
            lo = down[2]
            sample['native_up_ns'] = up[2]
            # Track the finger, the settle and the next animated scene separately.
            sample['scroll_ns'] = [list(map(int, row[1:])) for line in raw.splitlines()
                                   if line.startswith('ZX_SCROLL\t') and len(row := line.split('\t')) == 10
                                   and lo <= int(row[1]) <= hi]
            sample['scene_serials'] = [[int(t), int(serial)] for t, serial in re.findall(
                r'^draw=(\d+) serial=(\d+) size=', raw, re.M) if lo <= int(t) <= hi]
            sample['settle_ns'] = sorted({(int(a), int(b)) for a, b in re.findall(
                r'^ZX_PHASE\t2\t(\d+)\t(\d+)$', raw, re.M) if lo <= int(a) <= hi})
        sample.update(gesture=gesture, event=event)
    # Keep host work separate from GL submission and display presentation.
    sample.update(touch['render_events'](raw, lo, hi))
    sample['ui_work_ns'] = [[phase, int(a), int(b)] for phase, a, b in re.findall(
        r'^ZX_UI_WORK\t([\w-]+)\t(\d+)\t(\d+)$', raw, re.M) if lo <= int(a) <= int(b) <= hi]
    sample['three_draws'] = [[int(t), size, int(meshes)] for t, size, meshes in re.findall(
        r'^draw=(\d+) serial=\d+ size=(\d+x\d+) meshes=(\d+)', raw, re.M) if lo <= int(t) <= hi]
    sample.update(window_ns=[lo, hi], swaps_ns=[[a, b] for b, a in sorted(swaps.items()) if lo <= a <= b <= hi])
    moto['foreground']()
    if shell('pidof '+package) != pid:
        raise RuntimeError('Test process changed')
    return sample


def saved_mode(path):
    with closing(sqlite3.connect(path.as_uri()+'?mode=ro', uri=True)) as db:
        (value,), = db.execute("SELECT text FROM app_state WHERE key LIKE '%display-%'")
        style = json.loads(value.removeprefix('v:'))
        return {1: 'day', 2: 'night'}[json.loads(style)['theme'] if isinstance(style, str) else style['theme']]


def theme():
    # The live guest store commits to WAL. Reading the main file alone can
    # silently return the mode from the previous toggle.
    with TemporaryDirectory() as folder:
        for name in ('data.db', 'data.db-wal'):
            data = adb('exec-out', 'run-as', package, 'cat', 'files/ziran/entity/'+name)
            (Path(folder)/name).write_bytes(data)
        return saved_mode(Path(folder)/'data.db')


def memory(pid):
    text = shell('dumpsys meminfo '+pid)
    return int(re.search(r'^\s*TOTAL\s+(\d+)\s', text, re.M)[1])


def peak_rss_kb(status):
    match = re.search(r'^VmHWM:[ \t]+([1-9]\d*)[ \t]+kB$', status, re.M)
    if not match:
        raise ValueError('Missing process peak RSS')
    return int(match[1])


def exercise(folder, toggle, transitions=False):
    moto['wake']()
    moto['launch'](11)
    moto['tap'](628, 650, 1)  # Skip the tour here. See lumi-phone.py for all four steps.
    pid = shell('pidof '+package)
    if not pid.isdigit():
        raise RuntimeError('Missing test process')
    results = dict(initial_pss_kb=memory(pid), samples={})

    def record(label, gesture=None, expected=None):
        sample = measure(pid, gesture)
        sample['summary'] = summary(sample)
        if not gesture:
            sample['pss_kb'] = memory(pid)
        results['samples'][label] = sample
        (folder/'banners.json').write_text(json.dumps(results, separators=(',', ':'))+'\n')
        print(label, sample['summary'], len(sample['three_draws']), sample.get('pss_kb'), flush=True)
        if expected and touch['card']() != expected:
            raise RuntimeError('Wrong persisted card, expected '+expected)

    modes = set()
    for cycle in range(1 if transitions else 2):
        record('toggle-'+str(cycle), 'tap %d %d' % tuple(toggle))
        mode = theme()
        if mode in modes:
            raise RuntimeError('Theme did not change')
        modes.add(mode)
        for tab, cards in enumerate(CATEGORIES):
            if transitions and len(cards) == 1:
                continue
            if tab or cycle:
                record(mode+'/tab/'+cards[0], f'tap {90+180*tab} 125', cards[0])
            for index, source in enumerate(cards):
                target = cards[(index+1) % len(cards)]
                if transitions:
                    record(mode+'/swipe/'+source, SWIPE, target)
                    continue
                record(mode+'/idle/'+source, expected=source if tab or cycle or index else None)
                if source == 'workout-custom':
                    # banner-clock.ts stops motion after 30 seconds without input.
                    time.sleep(31)
                    record(mode+'/rest/'+source, expected=source)
                record(mode+'/swipe/'+source, SWIPE, target)
            if transitions:
                # 44 physical pixels are below the 40 layout-pixel threshold.
                record(mode+'/abort/'+cards[0], 'swipe 355 515 311 515 200', cards[0])
                for i in range(len(cards)):
                    record(mode+'/reverse/'+cards[-i], 'swipe 126 515 595 515 245', cards[-i-1])
    # Read the process lifetime peak outside all gesture windows. PSS snapshots
    # alone cannot measure transient peaks while textures change hands.
    status = shell(f'run-as {package} cat /proc/{pid}/status')
    if shell('pidof '+package) != pid:
        raise RuntimeError('Practice process changed during memory measurement')
    results['peak_rss_kb'] = peak_rss_kb(status)
    results['final_pss_kb'] = memory(pid)
    results['battery'] = practice['battery_summary'](shell('dumpsys battery'))
    (folder/'banners.json').write_text(json.dumps(results, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--toggle', type=int, nargs=2, default=(562, 208))
    parser.add_argument('--transitions', action='store_true',
                        help='Swipe both ways and below threshold on each multi-card tab')
    args = parser.parse_args()
    args.character = 0
    with (Path.home()/'.cache/harmony/moto.lock').open('a') as lock:
        # Queue behind other device tests. Polling once a second loses every
        # handoff to blocking waiters and can starve this benchmark.
        fcntl.flock(lock, fcntl.LOCK_EX)
        touch['run'](args, lambda folder: exercise(folder, args.toggle, args.transitions))
