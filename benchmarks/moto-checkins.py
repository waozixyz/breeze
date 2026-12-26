"""Summarize first or settled Moto check-ins from one timing APK and history size."""
import argparse
import json
import math
from pathlib import Path
from statistics import mean, median


def stages(report, first=False):
    events = {event['event_id']: event for event in report['events']}
    for tap in report['check_ins']:
        if (tap['attempt'] == 0) != first:
            continue
        event = events[tap['write']['event_id']]
        scene = min((s for s in event['scenes'] if s['outcome'] == 'presented'),
                    key=lambda s: s['swap_end_ns'])
        origin = mean(event['event_monotonic_bounds_ns'])
        swap = (scene['swap_end_ns'] - origin) / 1e6
        shown = mean(tap['presentation_ms'])
        row = {
            'input_to_receive': (event['receive_monotonic_bounds_ns'][1] - origin) / 1e6,
            'receive_to_dispatch': event['receive_to_dispatch_ms'],
            'dispatch': event['dispatch_ms'],
            'dispatch_to_submit': scene['dispatch_to_submit_ms'],
            'submit_to_swap_start': scene['submit_to_swap_start_ms'],
            'swap': scene['swap_ms'],
            'swap_to_next_presentation': shown - swap,
            'input_to_swap': swap,
            'input_to_next_presentation': shown,
        }
        # CPU is nested in dispatch. Clock precision can make the difference
        # slightly negative. Keep that visible and never add CPU to elapsed.
        if 'dispatch_cpu_ms' in event:
            row['dispatch_cpu'] = event['dispatch_cpu_ms']
            row['dispatch_elapsed_minus_cpu'] = event['dispatch_ms'] - event['dispatch_cpu_ms']
        # A queued older buffer can become ready before this swap. Keep the
        # signed offset so the trace exposes ambiguous presentation matches.
        ready = tap.get('surface_ready_ns')
        if ready is not None:
            row['swap_to_surface_ready'] = (ready - scene['swap_end_ns']) / 1e6
            row['surface_ready_to_next_presentation'] = shown - (ready - origin) / 1e6
        yield row


def summarize(reports, first=False):
    if len({(r['apk_sha256'], r['habits']) for r in reports}) != 1:
        raise ValueError('Select reports for exactly one APK and habit count')
    rows = [row for report in reports for row in stages(report, first)]
    if not rows:
        raise ValueError('No first taps' if first else 'No settled taps')
    result = {'first_taps' if first else 'settled_taps': len(rows)}
    for name in rows[0]:
        if not all(name in row for row in rows):
            continue
        values = sorted(row[name] for row in rows)
        result[name + '_ms'] = dict(median=round(median(values), 2),
                                    p90=round(values[math.ceil(.9 * len(values)) - 1], 2),
                                    p95=round(values[math.ceil(.95 * len(values)) - 1], 2),
                                    maximum=round(values[-1], 2))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reports', nargs='+', type=Path)
    parser.add_argument('--first', action='store_true', help='Only the first check-in per launch')
    args = parser.parse_args()
    print(json.dumps(summarize([json.loads(p.read_text()) for p in args.reports], first=args.first), indent=2))
