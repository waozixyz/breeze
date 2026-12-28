"""Measure Habits on the Moto with a disposable, offline verification APK.

With --timing, tap Habits after the first launch frame, compare the first
check-in with three settled ones by default, and time the save through directory sync.
Record normal swipes and long flings, then force a failed write to check the
alert and rollback. Only synthetic guest records are used.
"""
import argparse
import datetime as dt
import fcntl
import hashlib
import json
from pathlib import Path
import random
import re
import runpy
import shlex
import struct
import subprocess
import time
import zipfile

from habits_watch import install_observer, observe_write


PACKAGE = 'xyz.waozi.inbx'
# Only the paired Practice harness opts into the second physical device.
PIXEL = globals().get('PRACTICE_PIXEL', False)
SERIAL = '09231JEC206210' if PIXEL else 'ZE2223BQZT'
ADB = '../../harmony/harmony/scripts/pixel-adb' if PIXEL else 'adb'


def physical_gesture(gesture):
    if not PIXEL:
        return gesture
    action, *args = gesture.split()
    count = {'tap': 2, 'swipe': 4}[action]
    # The two portrait screens have the same aspect ratio. Keep durations in ms.
    return ' '.join([action, *(str(round(int(x)*1.5)) for x in args[:count]), *args[count:]])


def adb(*args, data=None):
    return subprocess.check_output([ADB, '-s', SERIAL, *args], input=data, timeout=90)


def shell(command):
    return adb('shell', command).decode().strip()


def foreground():
    if not shell(f'dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" | grep -F {PACKAGE}/'):
        raise RuntimeError('Test package left the foreground')


def wake():
    if 'Awake' not in shell('dumpsys power | grep mWakefulness='):
        shell('input keyevent 224')  # KEYCODE_WAKEUP
        time.sleep(1)
    if 'Awake' not in shell('dumpsys power | grep mWakefulness='):
        raise RuntimeError('The Moto screen did not wake')


def tap(x, y, delay):
    foreground()
    shell('input ' + physical_gesture(f'tap {x} {y}'))
    time.sleep(delay)


def launch(delay):
    shell(f'monkey -p {PACKAGE} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1')
    time.sleep(delay)
    foreground()


def fixture(template, size):
    document = json.loads(template)
    records = json.loads(document['records'])
    base = records['habits'][0]
    records['days'] = []
    records['habits'] = []
    rng = random.Random(7)
    now = int(time.time())
    today = dt.date.today()
    dates = [int((today - dt.timedelta(days=k)).strftime('%Y%m%d')) for k in range(1, 731)]
    for index in range(size):
        habit = dict(base, id=f'made{index:03}', name=f'Fixture {index + 1}',
                     sort_order=index, counter_enabled=False, updated_at=now,
                     deleted_at=0, deactivated=False)
        records['habits'].append(habit)
        for k, date in enumerate(dates, 1):
            if rng.random() < .6:
                records['days'].append(dict(habit_id=habit['id'], local_date=date,
                                           completed=True, count=1, session_count=0,
                                           updated_at=now-k*86400, completion_minute=600))
    document['records'] = json.dumps(records, separators=(',', ':'))
    return json.dumps(document, separators=(',', ':')).encode(), len(records['days'])


def seed(path, data):
    shell('am force-stop ' + PACKAGE)
    adb('shell', '-T', f"run-as {PACKAGE} sh -c 'cat > {path}'", data=data)
    if shell(f'run-as {PACKAGE} sha256sum {path}').split()[0] != hashlib.sha256(data).hexdigest():
        raise RuntimeError('Fixture write failed')


def presented(report):
    # SurfaceFlinger returns requested, actual and ready timestamps. A pending
    # frame has INT64_MAX in the presentation column. Older frames can linger.
    return {int(row[1]) for line in report.splitlines()
            if len(row := line.split()) == 3 and row[1].isdigit() and 0 < int(row[1]) < 2**63-1}


def surface_ready(report, presentation):
    """Keep a ready fence only for the exact presentation we sampled."""
    stamps = [int(row[2]) for line in report.splitlines()
              if len(row := line.split()) == 3 and row[1] == str(presentation)
              and row[2].isdigit()]
    if len(stamps) == 1 and 0 < stamps[0] <= presentation:
        return stamps[0]
    return None


def find_layer():
    found = [name.strip() for name in shell('dumpsys SurfaceFlinger --list').splitlines()
             if name.strip().startswith('SurfaceView') and PACKAGE in name
             and 'Background' not in name and (not PIXEL or '(BLAST)' in name)]
    if len(found) != 1:
        raise RuntimeError(f'Expected one app presentation layer, found {len(found)}')
    return found[0]


def input_trace(pid):
    raw = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_INPUT:I', '*:S').decode()
    return [line for line in raw.splitlines() if line.startswith('ZX_INPUT\t')]


def input_collector():
    return runpy.run_path(
        '../../ziran/ziran/tests/benchmarks/platform-runners/input_latency.py')['collect']


def input_marker(pid):
    """Anchor probes on the last event id: the logcat ring may drop old lines,
    so a line count from an earlier dump is not a stable boundary."""
    return max((int(line.split('\t')[3]) for line in input_trace(pid)
                if line.startswith('ZX_INPUT\t1\tinput\t')), default=0)


def input_window(lines, marker):
    # Logcat can evict the start of an old dispatch while retaining its swap.
    # Keep the measured events and their scene IDs together, including scenes
    # logged before dispatch completion. Validate the selected records in full.
    rows = [(line, line.split('\t')) for line in lines]
    scenes = {f[3] for _, f in rows if f[2] == 'scene' and int(f[4]) > marker}
    return [line for line, f in rows if (int(f[3]) > marker if f[2] in
            ('input', 'dispatch', 'cpu') else f[3] in scenes)]


def input_events(pid, marker):
    collect = input_collector()
    events = []
    lines = input_window(input_trace(pid), marker)
    if not lines:
        return events
    for e in collect(lines)['events']:
        first = min((s for s in e.get('scenes', []) if s.get('outcome') == 'presented'),
                    key=lambda s: s['swap_end_ns'], default=None)
        events.append(dict(event_id=e['event_id'], outcome=e['outcome'],
                           receive_monotonic_bounds_ns=e.get('receive_monotonic_bounds_ns'),
                           dispatch_start_ns=e.get('dispatch_start_ns'),
                           first_scene=first,
                           dispatch_end_ns=e.get('dispatch_end_ns'),
                           receive_to_dispatch_ms=e.get('receive_to_dispatch_ms'),
                           dispatch_ms=e.get('dispatch_ms'),
                           dispatch_cpu_ms=e.get('dispatch_cpu_ms'),
                           input_to_swap_bounds_ms=e.get('input_to_swap_bounds_ms'),
                           event_monotonic_bounds_ns=e.get('event_monotonic_bounds_ns'),
                           first_swap_ns=first['swap_end_ns'] if first else None))
    return events


def present_bounds(frames, event):
    """Estimate time to the next SurfaceFlinger presentation in milliseconds.

    The interval covers input clock uncertainty. The first frame shown after
    the swap may still be an older queued buffer.
    """
    bounds = event.get('event_monotonic_bounds_ns')
    if not bounds or len(bounds) != 2:
        raise RuntimeError('The tap event has no monotonic bounds')
    swap = event.get('first_swap_ns')
    if not swap:
        raise RuntimeError('The tap has no successful swap')
    shown = sorted(t for t in frames if t > swap)
    if not shown:
        raise RuntimeError('No presented frame followed the tap swap')
    return [round(max(0, shown[0] - bounds[1]) / 1e6, 2),
            round((shown[0] - bounds[0]) / 1e6, 2)]


def frame_kind(rect):
    # A scrollbar fade redraws only its narrow strip; content damage is wider.
    if rect is None:
        return 'unattributed'
    if not rect[2] or not rect[3]:
        return 'empty'
    return 'scrollbar_fade' if rect[2] <= 16 else 'content'


def frame_swaps(log):
    damage, swaps = {}, {}
    for line in log.splitlines():
        fields = line.split()
        if line.startswith('ZX_DAMAGE\t') and len(fields) == 6:
            damage[int(fields[1])] = list(map(int, fields[2:]))
        elif line.startswith('ZX_FRAME\t') and len(fields) == 4 and fields[3] == '1':
            swaps[int(fields[2])] = int(fields[1])
    return damage, swaps


def tap_frames(log, swap_ns):
    """Match the input timer to the frame timer just after EGL returns."""
    damage, swaps = frame_swaps(log)
    # Both timestamps bracket the same successful return. Avoid attributing
    # a later frame to this tap if the device has dropped the log entry.
    matched = [end for end in swaps if 0 <= end - swap_ns < 1_000_000]
    if len(matched) != 1:
        return None
    start = matched[0]
    repairs, regions = {}, {}
    for line in log.splitlines():
        fields = line.split()
        if line.startswith('ZX_REPAIR\t') and len(fields) == 7:
            repairs[int(fields[1])] = dict(age=int(fields[2]), rect=list(map(int, fields[3:])))
        elif line.startswith('ZX_REGIONS\t') and len(fields) == 4:
            regions[int(fields[1])] = dict(count=int(fields[2]), pixels=int(fields[3]))
    for end in repairs.keys() & regions.keys():
        repairs[end].update(regions[end])
    return [dict(repair=repairs.get(end), after_ms=round((end - start) / 1e6, 2), rect=damage.get(end),
                 kind=frame_kind(damage.get(end)))
            for end in sorted(swaps) if start <= end < start + 120_000_000]


def late_frames(times, log, threshold_ms=50):
    """Correlate gaps with successful swaps inside them, never a stale redraw."""
    damage, swaps = frame_swaps(log)
    scroll = {}
    waits = []
    for line in log.splitlines():
        if line.startswith('ZX_PHASE\t1\t'):
            fields = line.split()
            if len(fields) == 4:
                waits.append(tuple(map(int, fields[2:])))
            continue
        if not line.startswith('ZX_SCROLL\t'):
            continue
        fields = line.split()
        if len(fields) != 10:
            continue
        start, end, glide, fading, swap_start, offset, low, high, capture = map(int, fields[1:])
        if swaps.get(end) == start and start <= swap_start <= end:
            scroll[end] = dict(glide=bool(glide), fading=bool(fading), capture=capture,
                               offset=offset, low=low, high=high,
                               draw_ms=round((swap_start - start) / 1e6, 2),
                               swap_ms=round((end - swap_start) / 1e6, 2))
    late = []
    for index, (previous, shown) in enumerate(zip(times, times[1:]), 1):
        gap = round((shown - previous) / 1e6, 2)
        if shown - previous <= threshold_ms * 1_000_000:
            continue
        # SurfaceFlinger can queue frames. The latest swap is a diagnostic,
        # not proof that it supplied the buffer presented at this instant.
        inside = sorted(end for end in swaps if previous < end <= shown)
        swap = inside[-1] if inside else None
        # Count every successful swap, including buffers that may have queued
        # behind another. Phase 1 only logs GPU waits of at least 1 ms.
        wait_ns = sum(max(0, min(end, shown) - max(start, previous)) for start, end in waits)
        rect = damage.get(swap)
        late.append(dict(index=index, gap_ms=gap, scroll=scroll.get(swap),
                         swaps=len(inside), logged_gpu_wait_ms=round(wait_ns / 1e6, 2),
                         first_swap_ms=round((inside[0] - previous) / 1e6, 2) if inside else None,
                         swap_age_ms=round((shown - swap) / 1e6, 2) if swap else None,
                         draw_and_swap_ms=round((swap - swaps[swap]) / 1e6, 2) if swap else None,
                         rect=rect, kind=frame_kind(rect)))
    return late


def gap_details(times, log, latency=''):
    # Keep the legacy >50 ms series separate. A missed 60 Hz refresh often
    # lasts only 33 ms, so retain the draw and swap timings for those too.
    misses = late_frames(times, log, 30)
    kinds = ('content', 'scrollbar_fade', 'empty', 'unattributed')
    result = dict(over_30_ms_by_kind={kind: sum(frame['kind'] == kind for frame in misses)
                                      for kind in kinds}, late_frames=[], gaps_30_to_50_ms=[])
    for frame in misses:
        i = frame['index']
        frame['ui_work'] = work_spans(log, times[i - 1], times[i], times[i - 1])
        # Match the actual presentation independently of the swap queue. A
        # queued buffer can be ready even before the preceding presentation.
        ready = surface_ready(latency, times[i])
        if ready is not None:
            frame['previous_to_ready_ms'] = round((ready - times[i - 1]) / 1e6, 2)
            frame['ready_to_display_ms'] = round((times[i] - ready) / 1e6, 2)
            # A late buffer can be masked by an earlier one waiting in the
            # display queue. Measure the actual production interval as well.
            prior = surface_ready(latency, times[i - 1])
            if prior is not None and prior <= ready:
                frame['ready_interval_ms'] = round((ready - prior) / 1e6, 2)
        key = 'late_frames' if times[i] - times[i - 1] > 50_000_000 else 'gaps_30_to_50_ms'
        result[key].append(frame)
    return result


def glide_limits(times, log):
    """Report consecutive swaps at and beyond a mounted list boundary."""
    _, swaps = frame_swaps(log)
    poses = {}
    for line in log.splitlines():
        fields = line.split()
        if line.startswith('ZX_SCROLL\t') and len(fields) == 10 and fields[3] == '1':
            poses[int(fields[2])] = tuple(map(int, fields[6:]))
    hits = []
    ends = sorted(end for end in swaps if times[0] <= end <= times[-1])
    for i, (last, now) in enumerate(zip(ends, ends[1:])):
        if last not in poses or now not in poses:
            continue
        offset, low, high, capture = poses[last]
        place, _, _, following = poses[now]
        if (low < 0 or place < 0 or capture == following or
                not (place > offset == high or place < offset == low)):
            continue
        # A swap can be on time while the old picture barely moves and the
        # next picture jumps. Keep signed steps in the same capture only.
        previous = poses.get(ends[i - 1]) if i else None
        prior_step = (offset - previous[0] if previous and previous[0] >= 0 and
                      previous[3] == capture else None)
        hits.append(dict(offset=offset, next_offset=place, capture=capture,
                         prior_step_px=prior_step, next_step_px=place - offset,
                         next_capture=following, gap_ms=round((now - last) / 1e6, 2),
                         before_draw_ms=round((swaps[now] - last) / 1e6, 2)))
    return hits


def release_motion(event, log):
    """Count submitted list positions while the UI queues and handles release."""
    receipt = event.get('receive_monotonic_bounds_ns')
    until = event.get('dispatch_end_ns')
    if not receipt or not until:
        return None
    _, swaps = frame_swaps(log)
    positions = {}
    for line in log.splitlines():
        if not line.startswith('ZX_SCROLL\t'):
            continue
        fields = line.split()
        if len(fields) != 10 or fields[3] != '1':
            continue
        start, end = map(int, fields[1:3])
        offset = int(fields[6])
        if (receipt[1] <= start <= end <= until and swaps.get(end) == start
                and offset >= 0):
            positions[end] = offset
    ordered = sorted(positions)
    return dict(swaps=len(ordered), distinct_offsets=len(set(positions.values())),
                first_offset=positions[ordered[0]] if ordered else None,
                last_offset=positions[ordered[-1]] if ordered else None)


def swipe_start(times, log, latency, previous):
    """Measure display cadence from native touch receipt, independently of release."""
    touches = []
    for line in log.splitlines():
        fields = line.split()
        if len(fields) == 4 and fields[0] == 'ZX_TOUCH' and fields[3].isdigit():
            stamp = int(fields[3])
            if previous < stamp <= times[-1]:
                touches.append((fields[1], fields[2], stamp))
    if len(touches) != 2:
        return None
    (gesture, action, down), (other, end, up) = touches
    if gesture != other or action != '0' or end != '1' or up <= down:
        return None
    # Do not attribute buffers already waiting when the finger landed to input.
    shown = []
    ready = []
    for stamp in times:
        if stamp <= down:
            continue
        fence = surface_ready(latency, stamp)
        if fence is not None and fence < down:
            continue
        shown.append(stamp)
        ready.append(round((fence - down) / 1e6, 3) if fence is not None else None)
        if len(shown) == 3:
            break
    if len(shown) < 2:
        return None
    return dict(presented_ms=[round((t - down) / 1e6, 3) for t in shown], ready_ms=ready,
                first_interval_ms=round((shown[1] - shown[0]) / 1e6, 3),
                ui_work=work_spans(log, down, shown[1], down))


def swipe(layer, start, end, timing, ms=200):
    foreground()
    if timing is not None:
        pid = shell(f'pidof {PACKAGE}')
        if not pid.isdigit():
            raise RuntimeError('Expected one test process')
        marker = input_marker(pid)
    report = f'dumpsys SurfaceFlinger --latency {shlex.quote(layer)}'
    before, after = shell(f'{report}; echo BEGIN; input swipe 582 {start} 582 {end} {ms}; '
                          f'sleep 1.5; {report}').split('BEGIN')
    times = sorted(presented(after) - presented(before))
    foreground()
    if len(times) < 3:
        raise RuntimeError('Too few presented frames to compare')
    intervals = [b - a for a, b in zip(times, times[1:])]
    result = dict(frames=len(times), max_ms=round(max(intervals) / 1e6, 2),
                  over_30_ms=sum(ns > 30_000_000 for ns in intervals),
                  over_50_ms=sum(ns > 50_000_000 for ns in intervals))
    if timing is not None:
        events = input_events(pid, marker)
        if len(events) != 1 or events[0]['dispatch_ms'] is None:
            raise RuntimeError('Expected one dispatched swipe in the timing trace')
        result['intervals_ns'] = intervals
        result['release_to_dispatch_ms'] = events[0]['receive_to_dispatch_ms']
        result['release_dispatch_ms'] = events[0]['dispatch_ms']
        log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_DAMAGE:I', 'ZX_SCROLL:I', 'ZX_FRAME:I', 'ZX_PHASE:I', 'ZX_UI_WORK:I', '*:S').decode()
        result['swipe_start'] = swipe_start(times, log, after, max(presented(before), default=0))
        result['release_motion'] = release_motion(events[0], log)
        result['glide_limits'] = glide_limits(times, log)
        result.update(gap_details(times, log, after))
    time.sleep(1.8)
    return result


def return_fling(layer, timing):
    # On this Moto the first list pixel is y=251. A gesture on the fixed
    # header used to move the previously touched list without owning it.
    def rows():
        foreground()
        width, height, header, data = screen_frame(adb('exec-out', 'screencap'))
        if width != 720 or height < 1325:
            raise RuntimeError('Expected the Moto portrait viewport')
        # Exclude the scrollbar, header and system bars.
        return b''.join(data[start:start + 540 * 4] for start in
                        range(header + (350 * width + 90) * 4,
                              header + (1150 * width + 90) * 4, width * 4))

    before = rows()
    shell('input swipe 582 250 582 1300 90; sleep 1.5')
    if rows() != before:
        raise RuntimeError('Dragging the fixed heading moved the habit rows')
    # Keep the same 1050-pixel distance and 90 ms duration inside the list.
    result = swipe(layer, 275, 1325, timing, 90)
    if rows() == before:
        raise RuntimeError('The downward fling did not move habit rows')
    return dict(result, header_stable=True, rows_moved=True)


def screen_frame(data):
    """Parse a raw screencap: fields start at offset 0 with a 12- or 16-byte header."""
    width, height, _ = struct.unpack_from('<3I', data, 0)
    if not 0 < width < 4096 or not 0 < height < 8192:
        raise RuntimeError('Unreadable screencap header')
    for header in (12, 16):
        if len(data) == header + width * height * 4:
            return (width, height, header, data)
    raise RuntimeError('Unreadable screencap length')


def screencap(folder, name):
    """Capture the raw screen and keep the frame for local evidence."""
    foreground()
    frame = screen_frame(subprocess.check_output(
        ['adb', '-s', SERIAL, 'exec-out', 'screencap'], timeout=90))
    (Path(folder) / f'{name}.raw').write_bytes(frame[3])
    return frame


def snackbar_open(frame):
    """The dark toast spans most of the screen above the second day row."""
    width, _, lo, data = frame
    row = lo + 240 * width * 4
    return sum(data[row + x * 4] < 120 for x in range(0, width, 8)) > width / 16


def tick_pixels(frame, x, y):
    # Count the blue fill, excluding the green focus ring left by the tap.
    width, height, lo, data = frame
    if not 40 <= x < width - 40 or not 55 <= y < height - 55:
        raise RuntimeError('Day cell is outside the test screen')
    count = 0
    for py in range(y - 50, y + 50):
        offset = lo + 4 * (py * width + x - 30)
        for r, g, b, _ in struct.iter_unpack('4B', data[offset:offset + 240]):
            count += b > g + 24 and b > r + 65
    return count


def stored_days(raw, read_base):
    """Reconstruct the saved order independently of the app's decoder."""
    head = json.loads(raw)
    if head.get('version') != 2:
        return json.loads(head['records'])['days']
    history = head['history']
    if not re.fullmatch('[0-9a-f]{64}', history['id']):
        raise ValueError('Unexpected history id')
    base = read_base(history['id'])
    if hashlib.sha256(base).hexdigest() != history['digest']:
        raise ValueError('History digest mismatch')
    days = json.loads(base)
    if isinstance(days, str):
        days = json.loads(days)
    if len(days) != history['count']:
        raise ValueError('Wrong day count')
    edits = json.loads(head['document']['records'])['days']
    previous = -1
    for pos, row in zip(history['positions'], edits, strict=True):
        at = pos['at']
        if not previous < at <= len(days):
            raise ValueError('Bad day position')
        previous = at
        if pos['inserted']:
            days.insert(at, row)
        elif all(days[at][k] == row[k] for k in ('habit_id', 'local_date')):
            days[at] = row
        else:
            raise ValueError('Changed the wrong day')
    return days


def completions(raw, path=None):
    def read_base(key):
        return adb('exec-out', 'run-as', PACKAGE, 'cat', path + '-days-' + key)
    days = stored_days(raw, read_base)
    return {(row['habit_id'], row['local_date']) for row in days if row['completed']}


def rollback_probe(path, x, y, seeded, folder, size):
    """Fail one save and verify its rollback and toast without trusting coordinates.

    The probe taps the cell while the history directory is read-only, verifies
    the history bytes stayed untouched, then proves the coordinates hit an
    interactive day cell with a control tap that also measures the durable
    save, and undoes that tap to restore the original completions.
    """
    q = shlex.quote
    parent = path.rsplit('/', 1)[0]
    pid = shell(f'pidof {PACKAGE}')
    if not pid.isdigit():
        raise RuntimeError('Expected one test process')
    mode = shell(f'run-as {PACKAGE} stat -c %a {q(parent)}')
    if not mode.isdigit():
        raise RuntimeError('Could not read the history directory mode')
    pre = screencap(folder, f'rollback-{size}-pre')
    if snackbar_open(pre) or tick_pixels(pre, x, y):
        raise RuntimeError('Expected an unchecked day and no toast before the tap')
    before_sha = shell(f'run-as {PACKAGE} sha256sum {q(path)}').split()[0]
    shell(f'run-as {PACKAGE} chmod 555 {q(parent)}')
    try:
        tap(x, y, .25)
        during = screencap(folder, f'rollback-{size}-during')
        for _ in range(12):
            time.sleep(.8)
            after = screencap(folder, f'rollback-{size}-after')
            if snackbar_open(after) and not tick_pixels(after, x, y):
                break
        else:
            raise RuntimeError('Did not see the failure notice with a restored cell')
    finally:
        shell(f'run-as {PACKAGE} chmod {mode} {q(parent)}')
        if shell(f'run-as {PACKAGE} stat -c %a {q(parent)}') != mode:
            raise RuntimeError('Could not restore the history directory mode')
    saved = adb('exec-out', 'run-as', PACKAGE, 'cat', path)
    after_sha = hashlib.sha256(saved).hexdigest()
    if shell(f'run-as {PACKAGE} sha256sum {q(path)}').split()[0] != after_sha:
        raise RuntimeError('The saved history does not match its on-device digest')
    if after_sha != before_sha:
        raise RuntimeError('The failed save still changed the stored history')
    original = completions(seeded)
    if completions(saved, path) != original:
        raise RuntimeError('The failed tap left a completion behind')
    # The toast may expire between the storage checks and this capture.
    for _ in range(3):
        if not snackbar_open(screencap(folder, f'rollback-{size}-dismiss')):
            break
        tap(656, 240, 1.2)
    else:
        raise RuntimeError('The failure toast would not dismiss')
    # Check that this position really is interactive with a successful edit.
    control = observe_write(path, x, y, pid, input_trace, foreground)
    checked = completions(adb('exec-out', 'run-as', PACKAGE, 'cat', path), path)
    if not original < checked or len(checked) != len(original) + 1:
        raise RuntimeError('Expected a single new completion after restoring writes')
    observe_write(path, x, y, pid, input_trace, foreground)
    if completions(adb('exec-out', 'run-as', PACKAGE, 'cat', path), path) != original:
        raise RuntimeError('The control and undo taps did not restore the fixture')
    result = dict(cell=[x, y], history_unchanged=True, toast_seen=True, toast_gone=True,
                  preview_pixels=tick_pixels(during, x, y), restored_pixels=tick_pixels(after, x, y),
                  control=control)
    return result


def build_identity(apk):
    # The build path can be replaced while a multi-size run is in progress.
    # Read both digests from one open file and verify it against the device.
    with apk.open('rb') as source:
        digest = hashlib.file_digest(source, 'sha256').hexdigest()
        source.seek(0)
        with zipfile.ZipFile(source) as archive, archive.open('assets/app.zx') as image:
            return dict(apk_sha256=digest, image_sha256=hashlib.file_digest(image, 'sha256').hexdigest())


def open_habits():
    """Tap Habits after the first frame and wait for the matching swap."""
    install_observer()
    launch(.3)
    pid = shell(f'pidof {PACKAGE}')
    if not pid.isdigit():
        raise RuntimeError('Missing timing process')
    deadline = time.monotonic() + 35
    while True:
        frames = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_FRAME:I', '*:S')
        first = re.search(rb'^ZX_FRAME\t\d+\t(\d+)\t1$', frames, re.M)
        if first:
            break
        if time.monotonic() >= deadline:
            raise RuntimeError('No launch frame')
        time.sleep(.1)
    layer = find_layer()
    report = 'dumpsys SurfaceFlinger --latency ' + shlex.quote(layer)
    marker = input_marker(pid)
    tap(270, 1410, 0)
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        logs = input_trace(pid)
        # The second field is the trace version. The collector joins scene IDs to inputs.
        if any(line.startswith('ZX_INPUT\t1\tswap\t') for line in logs):
            tab = input_events(pid, marker)
            if len(tab) == 1 and tab[0]['first_swap_ns']:
                break
        time.sleep(.05)
    else:
        raise RuntimeError('No Habits tab swap')
    return pid, first, report, marker, tab[0]


def tab_work(log, tab):
    return work_spans(log, tab['receive_monotonic_bounds_ns'][1], tab['first_swap_ns'],
                      tab['dispatch_start_ns'])


def work_spans(log, lower, upper, start):
    """Keep whole overlapping spans. A frame can include a tree and layout."""
    spans = []
    captures = {}
    providers = {}
    for line in log.splitlines():
        fields = line.split('\t')
        if len(fields) == 9 and fields[0] == 'ZX_CAPTURE':
            # The renderer logs totals after submission. Never assign them to
            # a nearby frame if logcat dropped either half of the pair.
            if all(field.isdecimal() for field in fields[1:]):
                stamp, *values = map(int, fields[1:])
                providers[stamp] = values if stamp not in providers else None
            continue
        if len(fields) != 4 or fields[0] != 'ZX_UI_WORK':
            continue
        begin, end = map(int, fields[2:])
        if end <= lower or begin >= upper:
            continue
        spans.append(dict(phase=fields[1], start_ms=round((begin - start) / 1e6, 3),
                          end_ms=round((end - start) / 1e6, 3)))
        if fields[1] == 'capture':
            captures[begin] = (spans[-1], end - begin) if begin not in captures else None
    for stamp, values in providers.items():
        if not values or not captures.get(stamp):
            continue
        span, duration = captures[stamp]
        text, images, controls, labels, pictures, widgets, masks = values
        other = duration - text - images - controls
        if other >= 0:
            span['capture_work'] = dict(text_ms=text / 1e6, images_ms=images / 1e6,
                                        controls_ms=controls / 1e6, other_ms=other / 1e6,
                                        labels=labels, pictures=pictures, widgets=widgets,
                                        mask_attempts=masks)
    return spans


def slow_follow_up(log, swap, start):
    """Include work that starts after swap inside an already running frame."""
    spans = work_spans(log, swap, swap + 1_000_000_000, start)
    return [span for span in spans if span['phase'] == 'collection'
            or span['phase'].startswith(('rebuild-', 'callback-'))
            or span['end_ms'] - span['start_ms'] >= 1000 / 60]


def navigation(identity, path, template, sizes, iteration, folder, launches):
    """Alternate fixture order. Each sample starts with a new app process."""
    fixtures = {size: fixture(template, size) for size in sizes}
    for trial in range(launches):
        order = sizes if (trial + iteration) % 2 else reversed(sizes)
        for size in order:
            data, days = fixtures[size]
            wake()
            seed(path, data)
            temperature = shell('dumpsys battery | grep temperature')
            pid, first, report, _, tab = open_habits()
            deadline = time.monotonic() + 5
            while True:
                times = sorted(presented(shell(report)))
                if times and times[-1] > tab['first_swap_ns']:
                    break
                if time.monotonic() >= deadline:
                    raise RuntimeError('Missing tab presentation')
                time.sleep(.05)
            log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_UI_WORK:I', '*:S')
            row = dict(**identity, run=iteration, launch=trial + 1, habits=size, days=days,
                       ui_work=tab_work(log.decode(), tab),
                       battery_temperature=temperature, pid=int(pid), event=tab,
                       first_frame_to_tab_ms=round((tab['event_monotonic_bounds_ns'][0] - int(first[1])) / 1e6, 2),
                       presentation_ms=present_bounds(times, tab))
            name = f"tab-{identity['apk_sha256'][:12]}-{iteration}-{trial + 1}-{size}.json"
            with (folder / name).open('x') as stream:
                json.dump(row, stream)
            print(json.dumps(row), flush=True)


def idle_trees(log, first_swap, next_input):
    # Allow the initial reserve and the durable edit to settle. Exclude the
    # next touch, whose down event can precede the recorded lift.
    begin, end = first_swap + 2_000_000_000, next_input - 1_000_000_000
    if end <= begin:
        raise ValueError('Missing idle observation window')
    earliest = min((int(fields[2]) for line in log.splitlines()
                    if len(fields := line.split('\t')) == 4 and fields[0] == 'ZX_UI_WORK'),
                   default=None)
    if earliest is None or earliest > begin:
        # Input-only builds and truncated logs cannot establish an idle count.
        return None
    trees = [s for s in work_spans(log, begin, end, first_swap) if s['phase'] == 'tree']
    # A delayed redraw or collection can fall between the one-second tap
    # follow-up and the quiet window. Keep that work and its requesting nodes
    # separately from the idle count, only if the log covers the whole period.
    collections = redraws = None
    if earliest <= first_swap:
        spans = work_spans(log, first_swap, next_input, first_swap)
        collections = [s for s in spans if s['phase'] == 'collection']
        redraws = [s for s in spans if s['phase'] == 'tree' or s['phase'].startswith('rebuild-')]
    return dict(duration_ms=round((end - begin) / 1e6, 3), trees=trees,
                post_swap_collections=collections, post_swap_redraws=redraws)



def first_check_in(identity, path, data, size, iteration, folder, pairs):
    """Open Habits on the first rendered screen. Tap the first day as soon as
    the tab has swapped, then compare the very same cell after idle preparation.
    """
    before = completions(data)
    pid, first, report, marker, tab = open_habits()
    samples = []
    for attempt in range(2 * pairs):
        if attempt:
            time.sleep((15 if size == 60 else 25) if attempt == 1 else 1)
        saved = observe_write(path, 362, 303, pid, input_trace, foreground)
        latency = shell(report)
        times = sorted(presented(latency))
        events = input_events(pid, marker)
        day = events[-1]
        if day['event_id'] != saved['event_id'] or not day['first_swap_ns']:
            raise RuntimeError('Check-in has no correlated swap')
        low, high = day['event_monotonic_bounds_ns']
        row = dict(run=iteration, habits=size, attempt=attempt, write=saved,
                   receive_to_dispatch_ms=day['receive_to_dispatch_ms'],
                   dispatch_ms=day['dispatch_ms'], swap_ms=day['input_to_swap_bounds_ms'],
                   presentation_ms=present_bounds(times, day))
        present = next(t for t in times if t > day['first_swap_ns'])
        row['surface_ready_ns'] = surface_ready(latency, present)
        if attempt == 1:
            log = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_UI_WORK:I', '*:S')
            idle = idle_trees(log.decode(), first_swap, low)
        if not attempt:
            first_swap = day['first_swap_ns']
            shown = next(t for t in times if t > tab['first_swap_ns'])
            row.update(tab_wait_ms=tab['receive_to_dispatch_ms'],
                       tab_dispatch_ms=tab['dispatch_ms'],
                       tab_presentation_ms=present_bounds(times, tab),
                       first_frame_to_tab_ms=round((tab['event_monotonic_bounds_ns'][0] - int(first[1])) / 1e6, 2),
                       tab_to_check_in_ms=[round((t - shown) / 1e6, 2) for t in (low, high)])
        # Capture only after the latency sample. This confirms the actual cell
        # changed and reverted, independently of which queued frame was shown.
        if attempt == 0 or attempt == 2 * pairs - 1:
            frame = screencap(folder, f'cell-{size}-{pid}-{attempt}')
            pixels = tick_pixels(frame, 362, 303)
            if bool(pixels) != (attempt == 0):
                raise RuntimeError(f'Unexpected first-day fill after tap {attempt}: {pixels}')
            row['cell_fill_pixels'] = pixels
        samples.append(row)
        print(json.dumps(row), flush=True)
        head = adb('exec-out', 'run-as', PACKAGE, 'cat', path)
        row['document_bytes'] = len(head)
        current = completions(head, path)
        if not attempt:
            if len(current - before) != 1 or before - current:
                raise RuntimeError('First tap did not check one new day')
            checked = current
        if current != (before if attempt % 2 else checked):
            raise RuntimeError('Repeated taps did not toggle the same day')
    lines = input_trace(pid)
    stem = folder / f'habits-{size}-{pid}'
    with stem.with_suffix('.log').open('x') as log:
        log.write('\n'.join(lines) + '\n')
    report = input_collector()(lines)
    # Read once after all taps to avoid polling during the measured path.
    frames = adb('logcat', '-d', '-v', 'raw', '--pid=' + pid, 'ZX_DAMAGE:I',
                 'ZX_REPAIR:I', 'ZX_FRAME:I', 'ZX_UI_WORK:I', '*:S').decode()
    events = {e['event_id']: e for e in report['events']}
    report['tab_work'] = tab_work(frames, tab)
    for sample in samples:
        event = events[sample['write']['event_id']]
        swap = min(s['swap_end_ns'] for s in event['scenes'] if s['outcome'] == 'presented')
        sample['frames_120ms'] = tap_frames(frames, swap)
        start = event['dispatch_start_ns']
        sample['ui_work'] = work_spans(frames, event['receive_monotonic_bounds_ns'][1], swap, start)
        sample['slow_follow_up'] = slow_follow_up(frames, swap, start)
    report.update(package=PACKAGE, pid=int(pid), android=shell('getprop ro.build.version.release'),
                  habits=size, input_timing=True, check_ins=samples, idle=idle, **identity)
    with stem.with_suffix('.json').open('x') as out:
        json.dump(report, out, indent=2)


def record_result(folder, identity, kind, result):
    if folder is not None:
        name = f"{kind}-{identity['apk_sha256'][:12]}-{result['run']}-{result['habits']}.json"
        with (folder / name).open('x') as out:
            json.dump({**result, **identity}, out, indent=2)
    print(json.dumps(result), flush=True)


def measure(apk, iteration, timing, sizes, rollback_only, pairs, tab_launches=0):
    badging = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
    info = badging.splitlines()[0]
    if f"name='{PACKAGE}'" not in info or 'application-debuggable' not in badging:
        raise RuntimeError('Use a separate, debuggable verification APK')
    if 'android.permission.INTERNET' in badging:
        raise RuntimeError('The timing APK must not request Internet access')
    if shell('getprop ro.serialno') != SERIAL or shell('pm list packages ' + PACKAGE):
        raise RuntimeError('Expected the Moto with no existing verification install')
    identity = build_identity(apk)
    if 'Success' not in adb('install', apk).decode():
        raise RuntimeError('Install failed')
    try:
        installed = shell('pm path ' + PACKAGE).removeprefix('package:')
        if not installed or shell('sha256sum ' + shlex.quote(installed)).split()[:1] != [identity['apk_sha256']]:
            raise RuntimeError('Installed APK differs from the measured build')
        wake()
        launch(11)
        tap(628, 650, 1)  # Dismiss first-run guide.
        tap(270, 1410, 5)
        foreground()
        files = shell(f'run-as {PACKAGE} find files/ziran/habits -type f').splitlines()
        paths = [p for p in files if re.fullmatch(r'files/ziran/habits/[a-zA-Z0-9_.-]*habits-v1\.json', p)]
        if len(paths) != 1:
            raise RuntimeError('Expected a unique disposable guest document')
        template = adb('exec-out', 'run-as', PACKAGE, 'cat', paths[0])
        if tab_launches:
            navigation(identity, paths[0], template, sizes, iteration, timing, tab_launches)
            return
        for size in sizes:
            data, days = fixture(template, size)
            seed(paths[0], data)
            if rollback_only:
                install_observer()
                launch(32 if size == 200 else 17)
                tap(270, 1410, 23 if size == 200 else 13)
                print(json.dumps(rollback_probe(paths[0], 362, 415, data, timing, size)), flush=True)
                continue
            if timing is not None:
                first_check_in(identity, paths[0], data, size, iteration, timing, pairs)
            else:
                launch(26 if size == 200 else 12)
                tap(270, 1410, 20 if size == 200 else 10)
            foreground()
            layer = find_layer()
            result = dict(run=iteration, version=info.split("versionName='")[1].split("'")[0],
                          habits=size, days=days, up=swipe(layer, 1200, 500, timing),
                          down=swipe(layer, 500, 1200, timing),
                          fling_up=swipe(layer, 1300, 250, timing, 90),
                          fling_down=return_fling(layer, timing))
            record_result(timing, identity, 'motion', result)
            time.sleep(2)
            if timing is not None:
                # Exercise the cold reader too. The following control edit and
                # undo must preserve every completion across process death.
                old_pid = shell(f'pidof {PACKAGE}')
                shell('am force-stop ' + PACKAGE)
                launch(6)
                tap(270, 1410, 5)
                if shell(f'pidof {PACKAGE}') == old_pid:
                    raise RuntimeError('Expected a new process for the saved history')
                recovery = dict(run=iteration, habits=size, reopened=True,
                                rollback=rollback_probe(paths[0], 362, 415, data, timing, size))
                record_result(timing, identity, 'recovery', recovery)
    finally:
        if 'Success' not in adb('uninstall', PACKAGE).decode():
            raise RuntimeError('Could not remove the disposable test installation')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', nargs='+', type=Path)
    parser.add_argument('--runs', type=int, choices=range(1, 4), default=1)
    parser.add_argument('--timing', type=Path, help='Record taps on an input-timing build in this folder')
    parser.add_argument('--habits', type=int, choices=(60, 200), help='Run just one history size')
    parser.add_argument('--rollback-only', action='store_true', help='Isolate failed-write checks')
    parser.add_argument('--pairs', type=int, choices=range(2, 11), default=2,
                        help='Check and undo the same day this many times (default 2)')
    parser.add_argument('--tab-launches', type=int, choices=range(1, 21), default=0,
                        help='Measure only cold tab entry this many times per size per install')
    args = parser.parse_args()
    if args.tab_launches and (not args.timing or args.rollback_only or args.pairs != 2):
        parser.error('--tab-launches needs --timing without --rollback-only or --pairs')
    if args.pairs != 2 and (args.timing is None or args.rollback_only):
        parser.error('--pairs needs --timing and a check-in run')
    if args.rollback_only and not args.timing:
        parser.error('--rollback-only requires --timing')
    if args.timing is not None:
        args.timing.mkdir(parents=True, exist_ok=True)
    with (Path.home() / '.cache/harmony/moto.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        for iteration in range(1, args.runs + 1):
            for apk in args.apk:
                measure(apk, iteration, args.timing, [args.habits] if args.habits else (60, 200),
                        args.rollback_only, args.pairs, args.tab_launches)


if __name__ == '__main__':
    main()
