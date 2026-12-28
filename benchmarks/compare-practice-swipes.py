"""Compare matching Practice swipes, including gaps that straddle the end of motion."""
import argparse
import json
from pathlib import Path
import runpy

stats = runpy.run_path('benchmarks/moto-banner-report.py')['stats']


def metrics(sample, release):
    lo, hi = sample['window_ns']
    up = sample['native_up_ns']
    if release:
        end, = [a for phase, a, _ in sample['ui_work_ns'] if phase == 'release' and a >= up]
    else:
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


def compare(before, after, release=False):
    runs = [before['samples'], after['samples']]
    if runs[0].keys() != runs[1].keys():
        raise ValueError('Different gestures or themes')
    refresh, = {s['refresh_ns'] for run in runs for s in run.values()}
    keys = [k for k in runs[0] if '/swipe/' in k or '/reverse/' in k]
    if not keys or (not release and any(not run[k]['settle_ns'] for run in runs for k in keys)):
        raise ValueError('Missing card change or settle')
    if release:
        print('The release callback marks the boundary in both captures.')
    print(f'{len(keys)} matching changes at {refresh/1e6:.3f} ms per refresh. '
          'Times are median / p95 / worst in ms.')
    print('\n| Measure | Before | After |\n|---|---:|---:|')
    if 'peak_rss_kb' in before and 'peak_rss_kb' in after:
        old, new = before['peak_rss_kb'], after['peak_rss_kb']
        print(f'| Process peak RSS (MiB) | {old/1024:.1f} | {new/1024:.1f} ({(new/old-1):+.1%}) |')
    rows = [[metrics(run[k], release) for k in keys] for run in runs]
    for name in rows[0][0]:
        values = [stats([v for row in group for v in row[name]]) for group in rows]
        print(f'| {name} | {values[0]} | {values[1]} |')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', action='store_true',
                        help='Compare at release callback entry instead of scheduled settle end')
    parser.add_argument('captures', type=Path, nargs=2)
    args = parser.parse_args()
    compare(*(json.loads(path.read_text()) for path in args.captures), release=args.release)
