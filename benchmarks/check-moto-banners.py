"""Offline checks using the archived Moto trace and boundary conditions."""
from contextlib import closing
import json
from pathlib import Path
import runpy
import sqlite3
from tempfile import TemporaryDirectory

bench = runpy.run_path('benchmarks/moto-banners.py')
summary = bench['summary']
assert bench['peak_rss_kb']('VmPeak: 4000 kB\nVmHWM:\t   2432 kB\nVmRSS: 2024 kB') == 2432
for invalid in ('VmRSS: 2024 kB', 'VmHWM: 0 kB', 'VmHWM: 2432 MB'):
    try:
        bench['peak_rss_kb'](invalid)
    except ValueError:
        continue
    raise AssertionError('Accepted invalid peak RSS')
assert len({card for tab in bench['CATEGORIES'] for card in tab}) == 9
# A truncated old event can leave a scene and swap at the start of the ring.
window = bench['moto']['input_window']
trace_lines = ['ZX_INPUT\t1\t' + row.replace(' ', '\t') for row in (
    'scene 2 1 15', 'swap 2 20 21 1', 'scene 3 2 42', 'input 2 1 1 30 31',
    'dispatch 2 40 45', 'submit 3 47', 'swap 3 50 55 1')]
lines = window(trace_lines, 1)
assert lines == trace_lines[2:] and not window(lines, 2)
event, = bench['moto']['input_collector']()(lines)['events']
assert event['event_id'] == 2 and event['scenes'][0]['swap_end_ns'] == 55
ms = 1_000_000
sample = dict(refresh_ns=16*ms, window_ns=[10*ms, 110*ms],
              presentation_ns=[i*ms for i in (1, 14, 30, 54, 86, 125)],
              ready_ns=[i*ms for i in (1, 9, 20, 40, 65, 111)],
              gesture=bench['SWIPE'], swaps_ns=[[11*ms, 19*ms], [103*ms, 114*ms]],
              event=dict(dispatch_ms=1, input_to_swap_bounds_ms=[5, 7],
                         event_monotonic_bounds_ns=[12*ms, 14*ms], first_swap_ns=19*ms))
s = summary(sample)
assert s['intervals'] == dict(n=3, p50_ms=24, p95_ms=32, worst_ms=32)
assert s['jank'] == 1 and s['jank_pct'] == 33.33
assert s['render_swap']['n'] == 1 and s['render_swap']['p50_ms'] == 8
assert s['down_to_fresh_present_ms'] == 20 and s['longest_silence_ms'] == 32
assert s['input_to_next_present_after_swap_ms'] == [16, 18]
empty = summary(dict(sample, presentation_ns=[], ready_ns=[]))
assert empty['intervals'] == {'n': 0} and empty['jank_pct'] is None
assert empty['longest_silence_ms'] == 100 and empty['down_to_fresh_present_ms'] is None
trace = json.loads(Path('benchmarks/moto-practice-touch.json').read_text())['samples']
for card in bench['CATEGORIES'][0]:
    row = trace[card]
    event, = row['events']
    start = event['event_monotonic_bounds_ns'][1]
    result = summary(dict(row, event=event, window_ns=[start, start+500*ms]))
    assert result['intervals']['n'] > 0 and result['render_swap']['n'] > 0
    if event['outcome'] == 'not_presented':
        assert 'input_to_next_present_after_swap_ms' not in result
    else:
        assert result['input_to_next_present_after_swap_ms'][0] >= event['input_to_swap_bounds_ms'][0] - .01
with TemporaryDirectory() as folder:
    path = Path(folder)/'data.db'
    with closing(sqlite3.connect(path)) as db:
        db.execute('PRAGMA journal_mode=WAL')
        db.execute('CREATE TABLE app_state(key, text)')
        for mode, name in [(2, 'night'), (1, 'day')]:
            db.execute('INSERT OR REPLACE INTO app_state(rowid,key,text) VALUES(1,?,?)',
                       ('display-breeze-guest', 'v:'+json.dumps(json.dumps(dict(theme=mode)))))
            db.commit()
            assert bench['saved_mode'](path) == name
print('PASS nine cards, archived swipes, timing boundaries, stalled windows and live WAL theme changes')

from contextlib import redirect_stdout
from io import StringIO
captures = Path('benchmarks')
for path in sorted(path for name in ('moto', 'pixel4a') for kind in ('banners', 'transitions')
                   for path in captures.glob(f'{name}-{kind}-[0-9]*.json')):
    capture = json.loads(path.read_text())
    count = 18 if '-transitions-' in path.name else 47
    assert len(capture['samples']) == count
    for key, row in capture['samples'].items():
        assert summary(row) == row['summary'], key
        assert len(row['presentation_ns']) == len(row['ready_ns'])
        assert row['presentation_ns'] == sorted(set(row['presentation_ns']))
        assert row['snapshot_elapsed_s'] >= (2 if 'gesture' in row else 3)
    output = StringIO()
    with redirect_stdout(output):
        runpy.run_path('benchmarks/moto-banner-report.py')['report'](capture)
    if path.name.startswith('pixel4a-transitions-'):
        # The Pixel often omits the scheduled phase. Compare the same
        # release callback on every change in both builds instead.
        changes = [v for k, v in capture['samples'].items() if '/swipe/' in k or '/reverse/' in k]
        assert len(changes) == 14
        metrics = runpy.run_path('benchmarks/compare-practice-swipes.py')['metrics']
        for item in changes:
            assert metrics(item, True)['Motion intervals']
    else:
        doc = 'practice-phones.md' if path.name.startswith('pixel4a-') else 'moto-banners.md'
        assert output.getvalue() in (captures/doc).read_text()
    print('PASS all', count, 'recorded windows and published tables for', path.name)

compare = runpy.run_path('benchmarks/compare-practice-swipes.py')
first = compare['first_draw_display']
trace = json.loads((captures/'moto-transitions-286.json').read_text())['samples']
row = trace['night/swipe/meditation']
end = compare['boundary'](row, False)
assert round(first(row, end)/ms, 1) == 349.3
# The earlier cached frame and later draws cannot stand in for missing display data.
row = dict(three_draws=[[25, '1x1', 1], [45, '1x1', 1]], swaps_ns=[[20, 30], [40, 50]],
           displays_ns=[[1, 19, 34], [3, 50, 65]])
assert first(row, 10) is None and first(row, 35) == 30
assert first(row, 46) is None
row['displays_ns'].extend([[2, 30, 40], [2, 30, 41]])
assert first(row, 10) is None
print('PASS first Three display correlation, missing and ambiguous frames')

# The rounded worst interval is 50.0 ms, but one landing missed the deadline.
output = StringIO()
with redirect_stdout(output):
    compare['compare'](*(json.loads((captures/f'pixel4a-transitions-{build}.json').read_text())
                         for build in (284, 288)), release=True)
assert '1/14 (worst 50007609 ns)' in output.getvalue()
