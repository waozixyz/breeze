"""Compare matching Practice swipes, including gaps that straddle the end of motion."""
import argparse
import json
from pathlib import Path
import runpy

stats = runpy.run_path('benchmarks/moto-banner-report.py')['stats']


def first_draw_display(sample, end):
    """Match the first subsequent Three draw to its own displayed frame."""
    draw = min((t for t, _, _ in sample['three_draws'] if t >= end), default=None)
    if draw is None:
        return None
    swaps = [b for a, b in sample['swaps_ns'] if a <= draw <= b]
    if len(swaps) != 1:
        return None
    times = {at for _, swap, at in sample['displays_ns'] if swap == swaps[0] and at >= draw}
    return times.pop() - end if len(times) == 1 else None


def boundary(sample, release):
    if release:
        end, = [a for phase, a, _ in sample['ui_work_ns']
                if phase == 'release' and a >= sample['native_up_ns']]
        return end
    return sample['settle_ns'][-1][1]


def metrics(sample, release):
    lo, hi = sample['window_ns']
    up = sample['native_up_ns']
    end = boundary(sample, release)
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

    # A missed deadline can round to 50.0 ms in the summary above.
    counts = []
    for group in rows:
        gaps = [row['Longest gap across or after landing'][0] for row in group]
        counts.append(f'{sum(g > 50_000_000 for g in gaps)}/{len(gaps)} (worst {max(gaps)} ns)')
    print(f'| Landing windows over 50 ms | {counts[0]} | {counts[1]} |')

    if all('displays_ns' in run[k] and 'model_events' in run[k] for run in runs for k in keys):
        for tab, workout in [('Meditation', False), ('Workout', True)]:
            group = [k for k in keys if k.split('/')[-1].startswith('workout') == workout]
            if not group:
                continue
            decodes = [sum(event.startswith('stage=decode ') for k in group
                           for event in run[k]['model_events']) for run in runs]
            print(f'| {tab} decode events across {len(group)} windows | {decodes[0]} | {decodes[1]} |')
            pairs = [[first_draw_display(run[k], boundary(run[k], release)) for run in runs]
                     for k in group]
            matched = [pair for pair in pairs if None not in pair]
            left, right = [stats([pair[i] for pair in matched]) for i in range(2)]
            print(f'| {tab} first Three draw to screen, from boundary '
                  f'({len(matched)}/{len(group)} pairs) | {left} | {right} |')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', action='store_true',
                        help='Compare at release callback entry instead of scheduled settle end')
    parser.add_argument('captures', type=Path, nargs=2)
    args = parser.parse_args()
    compare(*(json.loads(path.read_text()) for path in args.captures), release=args.release)
