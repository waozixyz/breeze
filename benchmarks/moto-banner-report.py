"""Summarize real Moto banner captures without joining gaps across trials."""
import json
from pathlib import Path
import runpy
import sys

bench = runpy.run_path('benchmarks/moto-banners.py')


def stats(values):
    result = bench['distribution'](values)
    if not result['n']:
        return '—'
    return '{p50_ms:.1f} / {p95_ms:.1f} / {worst_ms:.1f}'.format(**result)


def row(name, trials):
    gaps, renders, fresh = [], [], []
    jank = draws = 0
    for sample in trials:
        lo, hi = sample['window_ns']
        times = [t for t in sample['presentation_ns'] if lo <= t <= hi]
        gaps.extend(b-a for a, b in zip(times, times[1:]))
        renders.extend(b-a for a, b in sample['swaps_ns'] if lo <= a <= b <= hi)
        result = bench['summary'](sample)
        jank += result['jank']
        draws += len(sample['three_draws'])
        if result.get('down_to_fresh_present_ms') is not None:
            fresh.append(result['down_to_fresh_present_ms']*1e6)
    fraction = f'{jank}/{len(gaps)} ({100*jank/len(gaps):.1f}%)' if gaps else '—'
    print(f'| {name} | {stats(gaps)} | {fraction} | {stats(renders)} | {draws} | {stats(fresh)} |')


def frame_report(data):
    print('| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |')
    print('|---|---:|---:|---|---|')
    for key, sample in data['samples'].items():
        if '/idle/' not in key:
            continue
        times = sample['presentation_ns']
        gaps = len(times) - 1
        rate = f'{gaps * 1e9 / (times[-1] - times[0]):.1f}' if gaps > 0 else '—'
        slow = bench['summary'](sample)['jank']
        misses = f'{slow}/{gaps}' if gaps > 0 else '—'
        work = [b-a for phase, a, b in sample['ui_work_ns'] if phase == 'frame']
        sizes = ', '.join(sorted({size for _, size, _ in sample['three_draws']}))
        print(f"| {key.replace('/idle/', ' ')} | {rate} | {misses} | {stats(work)} | {sizes} |")


def transition_report(samples):
    rows = [s for s in samples.values() if s.get('settle_ns')]
    if not rows:
        return
    starts, gaps, tail, trees, renders, downs, calls = [], [], [], [], [], [], 0
    for s in rows:
        lo, hi = s['window_ns']
        up = s['native_up_ns']
        end = s['settle_ns'][-1][1]
        downs.append(up-lo)
        shown = [t for t in s['presentation_ns'] if lo <= t <= end]
        gaps.extend(b-a for a, b in zip(shown, shown[1:]))
        after = [end]+[t for t in s['presentation_ns'] if end < t <= hi]+[hi]
        tail.append(max(b-a for a, b in zip(after, after[1:])))
        slides = [(a, b) for a, b, sliding, *_ in s['scroll_ns'] if sliding]
        if slides:
            starts.append(slides[0][1]-lo)
        renders.extend(b-a for a, b in slides)
        trees.extend(b-a for phase, a, b in s['ui_work_ns'] if phase == 'tree' and a >= up)
        calls += sum(t <= end for t, _ in s['scene_serials'])
    print(f'\n{len(rows)} native settles, {len(renders)} sliding swaps in the capture windows and {calls} Three draws through the scheduled end of motion.\n')
    print('| Phase | Samples | Median / p95 / worst ms |')
    print('|---|---:|---|')
    for title, values in [('Native down to up', downs), ('Down to first sliding swap', starts),
                          ('Presentation gaps through settle', gaps), ('Sliding render to swap', renders),
                          ('Tree rebuild after release', trees), ('Longest silence after settle', tail)]:
        print(f'| {title} | {len(values)} | {stats(values)} |')


def report(data):
    samples = data['samples']
    if 'final_pss_kb' not in data:
        raise ValueError('Incomplete capture')
    if any('/reverse/' in key for key in samples):
        mode, = {key.split('/')[0] for key in samples if '/reverse/' in key}
        for cards in bench['CATEGORIES']:
            if len(cards) > 1:
                for kind in ('swipe', 'reverse', 'abort'):
                    for card in cards[:1] if kind == 'abort' else cards:
                        if f'{mode}/{kind}/{card}' not in samples:
                            raise ValueError(f'Missing {mode} {kind} for {card}')
        transition_report(samples)
        return
    for mode in ('day', 'night'):
        for category in bench['CATEGORIES']:
            for card in category:
                for kind in ('idle', 'swipe'):
                    if f'{mode}/{kind}/{card}' not in samples:
                        raise ValueError(f'Missing {mode} {kind} for {card}')
    if 'ui_work_ns' in samples['day/idle/whm']:
        frame_report(data)
        print()
    print('| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |')
    print('|---|---|---|---|---:|---|')
    for kind in ('idle', 'swipe', 'tab', 'rest'):
        row('both '+kind, [v for k, v in samples.items() if '/'+kind+'/' in k])
    for mode in ('day', 'night'):
        for kind in ('idle', 'swipe', 'tab', 'rest'):
            trials = [s for key, s in samples.items() if key.startswith(f'{mode}/{kind}/')]
            if trials:
                row(f'{mode} {kind}', trials)
    row('theme taps', [v for k, v in samples.items() if k.startswith('toggle-')])
    print('\n| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |')
    print('|---|---:|---|---:|---|---:|---:|')
    for key, sample in samples.items():
        if '/swipe/' in key:
            idle = samples[key.replace('/swipe/', '/idle/')]
            times = idle['presentation_ns']
            lo, hi = sample['window_ns']
            active = [t for t in sample['presentation_ns'] if lo <= t <= hi]
            result = bench['summary'](sample)
            card = key.replace('/swipe/', ' ')
            print(f"| {card} | {len(times)} | {stats([b-a for a,b in zip(times,times[1:])])} "
                  f"| {idle['pss_kb']/1024:.1f} | {stats([b-a for a,b in zip(active,active[1:])])} "
                  f"| {result['longest_silence_ms']:.1f} | {result['down_to_fresh_present_ms']} |")
    print('\n| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |')
    print('|---|---:|---:|---|---|')
    for key, sample in samples.items():
        if sample.get('gesture', '').startswith('tap'):
            result = bench['summary'](sample)
            def bounds(values):
                return '–'.join(f'{v:.1f}' for v in values) if values else '—'
            print(f"| {key} | {sample['event']['dispatch_cpu_ms']:.1f} | {result['dispatch_ms']:.1f} "
                  f"| {bounds(result['input_to_swap_ms'])} | {bounds(result.get('input_to_next_present_after_swap_ms'))} |")
    transition_report(samples)
    memory = [data['initial_pss_kb']]+[s['pss_kb'] for s in samples.values() if 'pss_kb' in s]+[data['final_pss_kb']]
    print(f'\nPSS started at {memory[0]/1024:.1f} MiB, reached {max(memory)/1024:.1f} MiB in samples and ended at {memory[-1]/1024:.1f} MiB.')


if __name__ == '__main__':
    report(json.loads(Path(sys.argv[1]).read_text()))
