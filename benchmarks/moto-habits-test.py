"""Offline checks for the pure parts of benchmarks/moto-habits.py."""
import contextlib
import io
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import tempfile
import zipfile

from habits_watch import _saved_event, _timing


def load(filename="moto-habits.py"):
    spec = importlib.util.spec_from_file_location(
        'moto_habits', Path(__file__).with_name(filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check(condition, message):
    if not condition:
        raise SystemExit('FAIL ' + message)


def test_record_result(m):
    identity = dict(apk_sha256='a' * 64, image_sha256='b' * 64)
    row = dict(run=1, habits=60, up=dict(intervals_ns=[17000000]))
    with tempfile.TemporaryDirectory() as root, contextlib.redirect_stdout(io.StringIO()) as output:
        folder = Path(root)
        m.record_result(None, identity, 'motion', row)
        m.record_result(folder, identity, 'motion', row)
        check(output.getvalue().splitlines() == [json.dumps(row)] * 2, 'preserve stdout')
        path = folder / 'motion-aaaaaaaaaaaa-1-60.json'
        check(json.loads(path.read_text()) == {**row, **identity}, 'retain motion identity')
        try:
            m.record_result(folder, identity, 'motion', row)
        except FileExistsError:
            return
        check(False, 'preserve previous measurements')


def test_build_identity(m):
    with tempfile.TemporaryDirectory() as root:
        apk = Path(root) / 'timing.apk'
        with zipfile.ZipFile(apk, 'w') as archive:
            archive.writestr('assets/app.zx', b'first')
        expected = hashlib.sha256(apk.read_bytes()).hexdigest()
        identity = m.build_identity(apk)
        apk.write_bytes(b'another build')
        check(identity == dict(apk_sha256=expected, image_sha256=hashlib.sha256(b'first').hexdigest()),
              'keep installed build identity across sizes')


def test_swipe_start(m):
    log = ('ZX_TOUCH\t2\t0\t4000000\nZX_TOUCH\t2\t1\t8000000\n'
           'ZX_TOUCH\t3\t0\t20000000\nZX_UI_WORK\tcapture\t24000000\t28000000\n'
           'ZX_TOUCH\t3\t1\t110000000\n')
    times = [21000000, 40000000, 75000000, 92000000, 120000000]
    latency = '0 21000000 18000000\n0 40000000 32000000\n0 92000000 90000000'
    start = m.swipe_start(times, log, latency, 10000000)
    check(start == dict(presented_ms=[20, 55, 72], ready_ms=[12, None, 70],
                        first_interval_ms=35, ui_work=[dict(phase='capture', start_ms=4, end_ms=8)]),
          'swipe start excludes queued buffers and retains missing fences')
    check(m.swipe_start(times, log, latency, 0) is None, 'ambiguous gestures')
    check(m.swipe_start(times, log.replace('3\t1', '4\t1'), latency, 10000000) is None,
          'mismatched release')


def test_capture_work(m):
    log = ('ZX_UI_WORK\tcapture\t10000000\t20000000\n'
           'ZX_UI_WORK\tcapture\t20000000\t30000000\n')
    detail = 'ZX_CAPTURE\t10000000\t1500000\t2000000\t500000\t5\t3\t1\t2\n'
    first, second = m.work_spans(log + detail, 15000000, 23000000, 11000000)
    check(first == dict(phase='capture', start_ms=-1, end_ms=9,
                        capture_work=dict(text_ms=1.5, images_ms=2, controls_ms=.5,
                                          other_ms=6, labels=5, pictures=3, widgets=1,
                                          mask_attempts=2)), 'whole capture with disjoint providers')
    check(second == dict(phase='capture', start_ms=9, end_ms=19), 'no detail on adjacent frame')
    for partial in (detail + detail, detail.replace('1500000', '15000000'),
                    detail.replace('10000000', '10000001'), detail[:-4],
                    detail.replace('1500000', 'bad')):
        check(m.work_spans(log + partial, 0, 40000000, 0) == m.work_spans(log, 0, 40000000, 0),
              'incomplete or ambiguous detail cannot change capture timing')


def test_slow_follow_up(m):
    log = ('ZX_UI_WORK\tcapture\t14000000\t16000000\n'
           'ZX_UI_WORK\tcallbacks\t16000000\t21000000\n'
           'ZX_UI_WORK\trebuild-12\t20400000\t20500000\n'
           'ZX_UI_WORK\tcollection\t21000000\t141000000\n'
           'ZX_UI_WORK\tframe\t16000000\t141000000\n'
           'ZX_UI_WORK\tcollection\t1020000000\t1080000000\n')
    check(m.slow_follow_up(log, 20000000, 1000000) == [
        dict(phase='rebuild-12', start_ms=19.4, end_ms=19.5),
        dict(phase='collection', start_ms=20, end_ms=140),
        dict(phase='frame', start_ms=15, end_ms=140)],
        'post-swap collection inside an overlapping frame uses the dispatch clock')


def test_navigation():
    m = load()
    order = []
    m.fixture = lambda template, size: (size, 730)
    m.wake = lambda: None
    m.seed = lambda path, data: order.append(data)
    m.shell = lambda command: 'temperature: 300' if 'battery' in command else 'frames'
    m.presented = lambda text: [10000000, 11000000, 17000000]
    m.adb = lambda *args: (b'ZX_UI_WORK\tframe\t1000000\t4000000\n'
                           b'ZX_UI_WORK\tframe\t4000000\t7000000\n'
                           b'ZX_UI_WORK\ttree\t7500000\t8000000\n'
                           b'ZX_UI_WORK\tcapture\t9000000\t10500000\n'
                           b'ZX_UI_WORK\tframe\t11000000\t12500000\n')
    tab = dict(dispatch_start_ns=7000000, receive_monotonic_bounds_ns=[5000000, 6000000],
               first_swap_ns=11000000, event_monotonic_bounds_ns=[4000000, 6000000],
               dispatch_cpu_ms=2.5)
    m.open_habits = lambda: (str(len(order)), [None, b'1000000'], 'report', 0, tab)
    identity = dict(apk_sha256='a' * 64, image_sha256='b' * 64)
    with tempfile.TemporaryDirectory() as root, contextlib.redirect_stdout(io.StringIO()):
        for run in (1, 2):
            m.navigation(identity, 'guest', b'', (60, 200), run, Path(root), 2)
        rows = sorted((json.loads(p.read_text()) for p in Path(root).glob('*.json')),
                      key=lambda r: r['pid'])
        check([r['habits'] for r in rows] == [60, 200, 200, 60, 200, 60, 60, 200],
              'alternate cold fixtures across trials and installations')
        check(rows[0]['ui_work'] == [dict(phase='frame', start_ms=-3, end_ms=0),
                                     dict(phase='tree', start_ms=.5, end_ms=1),
                                     dict(phase='capture', start_ms=2, end_ms=3.5)],
              'keep overlapping work before dispatch and exclude unrelated frames')
        check(all(r['presentation_ms'] == [11, 13] and r['first_frame_to_tab_ms'] == 3
                  and r['event'] == tab and r['image_sha256'] == identity['image_sha256']
                  and r['battery_temperature'] == 'temperature: 300' for r in rows),
              'associate each launch with its timing bounds, temperature and image')


def test_delayed_trace():
    old = dict(event_id=2, outcome='presented')
    new = dict(event_id=3, outcome='presented')
    events = iter([[old], [dict(new, outcome='incomplete_dispatch')], [new]])
    check(_saved_event(2, lambda: next(events)) == new, 'wait for the original input frame')
    try:
        _saved_event(1, lambda: [old, new])
    except RuntimeError:
        pass
    else:
        raise SystemExit('FAIL accepted ambiguous inputs')


def test_durability():
    event = {'event_id': 4, 'event_monotonic_bounds_ns': [1000000, 3000000]}
    stamps = [9999999, 9999999, 12000000, 14000001]
    result = _timing(event, stamps)
    check(result['durable_lower_ms'] == 6.99 and result['durable_upper_ms'] == 13.01,
          'round both bounds outwards')
    stamps[0] = 0
    check(_timing(event, stamps)['durable_lower_ms'] is None, 'observer missed the temporary file')
    try:
        _timing(event, [0, 100000, 200000, 300000])
    except RuntimeError:
        pass
    else:
        raise SystemExit('FAIL accepted a stale write')


def test_present_bounds(m):
    ms = 10**6
    event = {'event_monotonic_bounds_ns': [1000 * ms, 1004 * ms],
             'first_swap_ns': 1050 * ms}
    frames = [1020 * ms, 1060 * ms, 1080 * ms]
    check(m.present_bounds(frames, event) == [56.0, 60.0],
          'bound starts after the swap and before the first present')
    plain = dict(event, first_swap_ns=None)
    try:
        m.present_bounds(frames, plain)
    except RuntimeError:
        pass
    else:
        raise SystemExit('FAIL accepted unrelated presentation without an input swap')


def test_presented(m):
    report = '123\n'
    report += '0\t0\t0\n'                     # pending placeholder, skipped
    report += '17129153\t1712915300000000\t1712915300000000\n'  # a real frame
    report += '17129153\t9223372036854775807\t1712915310000000\n'  # pending frame
    report += 'junk line\n'
    report += '17129153\t1712915345000000\t1712915345000000\n'
    check(m.surface_ready('1 30 21', 30) == 21, 'ready fence for matching frame')
    for bad in ('1 30 0', '1 31 25', '1 30 32', '1 30 20\n2 30 25', '1 30 pending'):
        check(m.surface_ready(bad, 30) is None, 'ignore invalid or ambiguous fence')
    frames = m.presented(report)
    check(frames == {1712915300000000, 1712915345000000}, 'presented picks actual-present ns')


def test_late_frames(m):
    log = ('ZX_DAMAGE\t100000000\t0\t0\t10\t55\n'
           'ZX_FRAME\t95000000\t100000000\t1\n'
           'ZX_FRAME\t138000000\t150000000\t0\n'
           'ZX_DAMAGE\t230000000\t0\t0\t600\t1200\n'
           'ZX_FRAME\t224500000\t230000000\t1\n'
           'ZX_SCROLL\t224500000\t230000000\t0\t1\t228000000\t42\t10\t50\t78\n')
    boundary = [110000000, 140000000, 170000001]
    check(not m.late_frames(boundary, log), 'keep legacy 50 ms threshold')
    miss, = m.late_frames(boundary, log, 30)
    check(miss['index'] == 2, 'use nanoseconds before rounding for the 30 ms target')
    detail = m.gap_details(boundary + [220000001, 270000002], log)
    check([f['index'] for f in detail['gaps_30_to_50_ms']] == [2, 3] and
          [f['index'] for f in detail['late_frames']] == [4] and
          detail['late_frames'][0]['scroll']['draw_ms'] == 3.5 and
          detail['over_30_ms_by_kind']['unattributed'] == 2,
          'retain each gap once and split by unrounded duration at 50 ms')
    work = ('ZX_UI_WORK\ttree\t160000000\t180000000\n'
            'ZX_UI_WORK\tlayout\t180000000\t190000000\n'
            'ZX_UI_WORK\tcapture\t240000000\t250000000\n'
            'ZX_UI_WORK\tframe\t155000000\t170000000\n')
    gap, = m.gap_details([170000000, 240000000], log + work)['late_frames']
    check(gap['ui_work'] == [dict(phase='tree', start_ms=-10, end_ms=10),
                             dict(phase='layout', start_ms=10, end_ms=20)],
          'preserve overlapping UI spans and exclude work touching only the endpoints')
    check(m.idle_trees('', 500000000, 10000000000) is None,
          'missing frame timing must not report zero rebuilds')
    idle = m.idle_trees('ZX_UI_WORK\ttree\t1000000000\t1100000000\n'
                        'ZX_UI_WORK\ttree\t4000000000\t4100000000\n'
                        'ZX_UI_WORK\tlayout\t4200000000\t4300000000\n'
                        'ZX_UI_WORK\ttree\t9600000000\t9700000000\n',
                        500000000, 10000000000)
    check(idle == dict(duration_ms=6500, post_swap_collections=None, post_swap_redraws=None,
                       trees=[dict(phase='tree', start_ms=3500, end_ms=3600)]),
          'count quiet trees separately from preparation, layout and the next input')
    observed = m.idle_trees('ZX_UI_WORK\tcapture\t470000000\t480000000\n'
                            'ZX_UI_WORK\trebuild-0\t1600000000\t1620000000\n'
                            'ZX_UI_WORK\ttree\t1630000000\t1650000000\n'
                            'ZX_UI_WORK\ttree\t10000000000\t10020000000\n'
                            'ZX_UI_WORK\tcollection\t1700000000\t1840000000\n'
                            'ZX_UI_WORK\tcollection\t9950000000\t10100000000\n'
                            'ZX_UI_WORK\tcollection\t10100000000\t10200000000\n',
                            500000000, 10000000000)
    check(observed['post_swap_redraws'] == [
        dict(phase='rebuild-0', start_ms=1100, end_ms=1120),
        dict(phase='tree', start_ms=1130, end_ms=1150)] and not observed['trees'],
        'capture delayed rebuilds before the idle window without counting the next tap')
    check(observed['post_swap_collections'] == [
        dict(phase='collection', start_ms=1200, end_ms=1340),
        dict(phase='collection', start_ms=9450, end_ms=9600)],
        'include deferred collection and overlap with the next input, exclude later work')
    stale, fresh = m.late_frames([100000000, 170000000, 240000000], log)
    check(stale['kind'] == 'unattributed' and stale['draw_and_swap_ms'] is None,
          'ignore swaps before the gap and failed swaps')
    check(stale['scroll'] is None and fresh['scroll'] == dict(
        glide=False, fading=True, capture=78, offset=42, low=10, high=50,
        draw_ms=3.5, swap_ms=2.0), 'match only the successful swap in the gap')
    check(fresh['kind'] == 'content' and fresh['draw_and_swap_ms'] == 5.5
          and fresh['swap_age_ms'] == 10, 'distinguish drawing from presentation')

    queued = (log + 'ZX_FRAME\t185000000\t190000000\t1\n'
              'ZX_PHASE\t1\t165000000\t174000000\n'
              'ZX_PHASE\t1\t235000000\t250000000\n'
              'ZX_PHASE\t2\t181000000\t184000000\n')
    latency = '1 170000000 145000000\n2 240000000 167000000'
    fenced, = m.gap_details([170000000, 240000000], queued, latency)['late_frames']
    check(fenced['previous_to_ready_ms'] == -3 and fenced['ready_to_display_ms'] == 73,
          'the matching buffer was ready before either swap inside the gap')
    check(fenced['ready_interval_ms'] == 22, 'compare consecutive buffers independently of swaps')
    for prior in ('', '1 170000000 169000000', '1 170000000 9223372036854775807'):
        partial = prior + '\n2 240000000 167000000'
        gap, = m.gap_details([170000000, 240000000], queued, partial)['late_frames']
        check('ready_interval_ms' not in gap and gap['ready_to_display_ms'] == 73,
              'missing, reversed or pending prior fences cannot establish production time')
    uncertain, = m.gap_details([170000000, 240000000], queued, latency + '\n' + latency)['late_frames']
    check('previous_to_ready_ms' not in uncertain and 'ready_to_display_ms' not in uncertain,
          'never infer a fence from queued swaps or duplicate timestamps')
    gap, = m.late_frames([170000000, 240000000], queued)
    check(gap['swaps'] == 2 and gap['first_swap_ms'] == 20 and gap['swap_age_ms'] == 10
          and gap['logged_gpu_wait_ms'] == 9 and stale['swaps'] == 0 and stale['first_swap_ms'] is None,
          'retain queued swaps and clip only logged GPU waits to the presentation interval')


def test_glide_limits(m):
    rows = [(10, 20, 1, 99, 0, 100, 1), (30, 40, 1, 100, 0, 100, 1),
            (101, 109, 1, 155, 55, 180, 2), (120, 130, 1, 55, 55, 180, 3),
            (150, 160, 1, 52, 5, 178, 4), (170, 190, 1, 5, 5, 178, 4),
            (200, 210, 0, 4, 0, 145, 5)]
    log = ''
    for start, end, glide, offset, low, high, capture in rows:
        log += f'ZX_FRAME\t{start}000000\t{end}000000\t1\n'
        log += (f'ZX_SCROLL\t{start}000000\t{end}000000\t{glide}\t0\t0\t'
                f'{offset}\t{low}\t{high}\t{capture}\n')
    event = dict(receive_monotonic_bounds_ns=[29000000, 30000000], dispatch_end_ns=160000000)
    check(m.release_motion(event, log) == dict(swaps=4, distinct_offsets=4,
          first_offset=100, last_offset=52), 'measure motion entirely inside release')
    check(m.release_motion({}, log) is None, 'missing input clock has no motion estimate')
    check(m.release_motion(event, log.replace('ZX_FRAME', 'dropped'))['swaps'] == 0,
          'ignore unmatched scroll records')
    hits = m.glide_limits([0, 220000000], log)
    check([(h['offset'], h['next_offset'], h['before_draw_ms']) for h in hits]
          == [(100, 155, 61), (55, 52, 20)], 'glide boundaries in both directions')
    check([(h['prior_step_px'], h['next_step_px']) for h in hits] == [(1, 55), (None, -3)],
          'capture boundaries must not fabricate a preceding step')
    check(m.glide_limits([40000000, 109000000], log)[0]['prior_step_px'] is None,
          'do not borrow a step from before the swipe')
    check(not m.glide_limits([110000000, 149000000], log), 'exclude surrounding swipes')


def test_frame_kind(m):
    log = ('ZX_FRAME\t100\t1005000\t1\n'
           'ZX_DAMAGE\t1005000\t1\t1\t500\t700\n'
           'ZX_REPAIR\t1005000\t2\t0\t0\t720\t1440\n'
           'ZX_FRAME\t1006000\t12000000\t1\n'
           'ZX_DAMAGE\t12000000\t0\t0\t0\t0\n'
           'ZX_FRAME\t13000000\t14000000\t-1\n'
           'ZX_FRAME\t15000000\t121005000\t1\n')
    check([s['kind'] for s in m.tap_frames(log, 1000000)] == ['content', 'empty'],
          'separate empty swaps from fades, excluding failed and later swaps')
    first, second = m.tap_frames(log, 1000000)
    check(first['repair'] == dict(age=2, rect=[0, 0, 720, 1440]) and
          first['rect'] == [1, 1, 500, 700] and second['repair'] is None,
          'separate back-buffer repair from visible changes and missing records')
    split, missing = m.tap_frames('ZX_REGIONS\t1005000\t3\t4600\n' + log, 1000000)
    check(split['repair'] == dict(age=2, rect=[0, 0, 720, 1440], count=3, pixels=4600)
          and missing['repair'] is None, 'match split repair area by successful swap timestamp')
    check(m.tap_frames(log, 3000000) is None, 'no match for missing frame')
    check(m.frame_kind([661, 100, 10, 179]) == 'scrollbar_fade', 'narrow rect is a scrollbar fade')
    check(m.frame_kind([0, 300, 640, 200]) == 'content', 'wide rect is content damage')
    check(m.frame_kind(None) == 'unattributed', 'missing damage is unattributed')


def test_fixture(m):
    # The documented deterministic fixture sizes from benchmarks/README.md.
    document = json.dumps({'records': json.dumps({'habits': [{
        'id': 'real', 'name': 'Real', 'sort_order': 0, 'counter_enabled': False,
        'updated_at': 0, 'deleted_at': 0, 'deactivated': False}]})})
    data, days60 = m.fixture(document, 60)
    data2, days200 = m.fixture(document, 200)
    check(days60 == 26356, f'60-habit fixture holds 26356 days, got {days60}')
    check(days200 == 87833, f'200-habit fixture holds 87833 days, got {days200}')
    first = json.loads(json.loads(data)['records'])
    second = json.loads(json.loads(data2)['records'])
    check(len(first['habits']) == 60 and len(second['habits']) == 200, 'habit counts')
    check(all(h['name'].startswith('Fixture ') for h in first['habits']), 'synthetic names')


def test_rollback(m):
    pixels = bytearray([250, 250, 250, 255]) * (720 * 540)
    frame = (720, 540, 0, pixels)
    check(not m.snackbar_open(frame), 'no toast')
    pixels[240*720*4:241*720*4] = bytes([32, 32, 32, 255]) * 720
    check(m.snackbar_open(frame), 'dark toast')
    o = (415*720 + 362)*4
    pixels[o:o+4] = bytes([151, 205, 199, 255])
    check(not m.tick_pixels(frame, 362, 415), 'focus does not count as a tick')
    pixels[o:o+4] = bytes([126, 183, 232, 255])
    check(m.tick_pixels(frame, 362, 415) == 1, 'tick fill')


def test_screencap_header(m):
    width, height = 720, 1560
    pixels = b'\x01' * (width * height * 4)
    for header in (struct.pack('<3I', width, height, 1),
                   struct.pack('<4I', width, height, 1, 0)):
        parsed = m.screen_frame(header + pixels)
        check(parsed[:3] == (width, height, len(header)),
              f'screencap {len(header)}-byte header parses')
    try:
        m.screen_frame(struct.pack('<3I', width, height, 1) + pixels[:-1])
    except RuntimeError:
        check(True, 'short screencap is rejected')
    else:
        raise SystemExit('FAIL short screencap accepted')


def test_return_fling():
    m = load()
    screen = bytearray(struct.pack('<3I', 720, 1560, 1) + bytes(720 * 1560 * 4))
    row = 12 + (500 * 720 + 200) * 4
    bar = 12 + (500 * 720 + 665) * 4
    m.foreground = lambda: None
    m.adb = lambda *args: screen

    def drag(command):
        check('swipe 582 250 582 1300 90' in command, 'keep the original header gesture')
        screen[bar] ^= 1

    def fling(layer, start, end, timing, duration):
        check((start, end, duration) == (275, 1325, 90), 'preserve fling distance and speed')
        screen[row] ^= 1
        return dict(frames=10)

    m.shell, m.swipe = drag, fling
    check(m.return_fling('layer', None) == dict(frames=10, header_stable=True, rows_moved=True),
          'scrollbar changes do not count as moving rows')
    for header, reason in ((True, 'fixed heading'), (False, 'did not move')):
        if header:
            m.shell = lambda command: fling('layer', 275, 1325, None, 90)
        else:
            m.shell, m.swipe = drag, lambda *args: {}
        try:
            m.return_fling('layer', None)
        except RuntimeError as error:
            check(reason in str(error), 'wrong gesture rejected')
        else:
            raise SystemExit('FAIL incorrect gesture accepted')


def test_stored_days(m):
    old = dict(habit_id='b', local_date=20261223, completed=True)
    edit = dict(old, completed=False)
    inserted = dict(old, habit_id='a')
    for body in ([old], json.dumps([old])):
        base = json.dumps(body).encode()
        history = dict(id='1' * 64, digest=hashlib.sha256(base).hexdigest(), count=1,
                       positions=[dict(at=0, inserted=True), dict(at=1, inserted=False)])
        head = json.dumps(dict(version=2, history=history,
                               document=dict(records=json.dumps(dict(days=[inserted, edit])))))
        check(m.stored_days(head, lambda key: base) == [inserted, edit], 'ordered history edits')
        try:
            m.stored_days(head, lambda key: base[:-1])
        except ValueError:
            pass
        else:
            raise SystemExit('FAIL corrupt history accepted')


def test_stages():
    m = load('moto-checkins.py')
    scene = dict(outcome='presented', swap_end_ns=31000000,
                 dispatch_to_submit_ms=4, submit_to_swap_start_ms=3, swap_ms=2)
    event = dict(event_id=5, event_monotonic_bounds_ns=[0, 2000000],
                 receive_monotonic_bounds_ns=[3999000, 4000000],
                 receive_to_dispatch_ms=2, dispatch_ms=16,
                 scenes=[dict(outcome='dropped'), dict(scene, swap_end_ns=50000000), scene])
    tap = dict(attempt=1, write=dict(event_id=5), presentation_ms=[42, 44])
    report = dict(apk_sha256='a', habits=60, events=[event], check_ins=[dict(attempt=0), tap])
    result = m.summarize([report])
    check(result['settled_taps'] == 1, 'exclude cold tap')
    check(result['input_to_receive_ms']['median'] == 3, 'clock midpoint')
    check(result['swap_to_next_presentation_ms']['median'] == 13, 'first successful swap')
    check('swap_to_surface_ready_ms' not in result, 'older reports have no ready timestamp')
    check('dispatch_cpu_ms' not in result, 'previous builds do not report thread CPU')
    measured = dict(report, events=[dict(event, dispatch_cpu_ms=13.75)])
    cpu = m.summarize([measured])
    check(cpu['dispatch_cpu_ms']['median'] == 13.75 and
          cpu['dispatch_elapsed_minus_cpu_ms']['median'] == 2.25, 'separate CPU from elapsed')
    check('dispatch_cpu_ms' not in m.summarize([measured, report]), 'avoid partial CPU cohorts')
    tap['surface_ready_ns'] = 29000000
    fenced = m.summarize([report])
    check(fenced['swap_to_surface_ready_ms']['median'] == -2, 'preserve early ready fence')
    check(fenced['surface_ready_to_next_presentation_ms']['median'] == 15, 'split display wait')
    cold = [dict(report, check_ins=[dict(tap, attempt=0), tap],
                 events=[dict(event, dispatch_ms=i)]) for i in range(1, 21)]
    first = m.summarize(cold, first=True)
    check(first['first_taps'] == 20 and first['dispatch_ms']['p95'] == 19,
          'separate first taps and use nearest-rank p95')
    for other in [dict(report, habits=200), dict(report, apk_sha256='b')]:
        try:
            m.summarize([report, other])
        except ValueError:
            continue
        raise SystemExit('FAIL mixed timing cohorts')


test_stages()
load_and_run = load()
test_build_identity(load_and_run)
test_record_result(load_and_run)
test_swipe_start(load_and_run)
test_capture_work(load_and_run)
test_slow_follow_up(load_and_run)
test_navigation()
test_delayed_trace()
test_durability()
test_stored_days(load_and_run)
test_present_bounds(load_and_run)
test_presented(load_and_run)
test_glide_limits(load_and_run)
test_frame_kind(load_and_run)
test_late_frames(load_and_run)
test_fixture(load_and_run)
test_rollback(load_and_run)
test_screencap_header(load_and_run)
test_return_fling()
print('PASS moto-habits offline checks')
