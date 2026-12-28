"""Compare matching Practice swipes, including gaps that straddle the end of motion."""
import json
from pathlib import Path
import runpy
import sys

stats = runpy.run_path('benchmarks/moto-banner-report.py')['stats']


def metrics(sample):
    lo, hi = sample['window_ns']
    up = sample['native_up_ns']
    end = sample['settle_ns'][-1][1]
    if not lo < up <= end < hi:
        raise ValueError('Incomplete settle window')
    shown = [t for t in sample['presentation_ns'] if lo <= t <= hi]
    if not shown or shown[0] > end or shown[-1] <= end:
        raise ValueError('No presentation on both sides of settle')
    intervals = list(zip(shown, shown[1:]))
    return {
        'Motion intervals': [b-a for a, b in intervals if b <= end],
        'Longest gap across or after landing': [max(b-a for a, b in intervals if b > end)],
        'Tree work per release': [sum(b-a for phase, a, b in sample['ui_work_ns']
                                      if phase == 'tree' and a >= up)],
        'Layout work per release': [sum(b-a for phase, a, b in sample['ui_work_ns']
                                        if phase == 'layout' and a >= up)],
    }


def compare(before, after):
    runs = [before['samples'], after['samples']]
    if runs[0].keys() != runs[1].keys():
        raise ValueError('Different gestures or themes')
    refresh, = {s['refresh_ns'] for run in runs for s in run.values()}
    keys = [k for k in runs[0] if '/swipe/' in k or '/reverse/' in k]
    if not keys or any(not run[k]['settle_ns'] for run in runs for k in keys):
        raise ValueError('Missing card change or settle')
    print(f'{len(keys)} matching changes at {refresh/1e6:.3f} ms per refresh. '
          'Times are median / p95 / worst in ms.')
    print('\n| Measure | Before | After |\n|---|---:|---:|')
    rows = [[metrics(run[k]) for k in keys] for run in runs]
    for name in rows[0][0]:
        values = [stats([v for row in group for v in row[name]]) for group in rows]
        print(f'| {name} | {values[0]} | {values[1]} |')


if __name__ == '__main__':
    compare(*(json.loads(Path(path).read_text()) for path in sys.argv[1:]))
