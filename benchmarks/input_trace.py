"""Validate and summarize observed instrumented input rows; never infer causes."""
import math

MODES = ('diary', 'floating_ticking', 'floating_paused')
COUNTS = ('input_trees', 'frame_trees', 'binding_calls', 'retained_bindings',
          'binding_rebuilds', 'callbacks', 'ordinary_requests')


def validate(rows):
    expected = {(mode, trial, sample) for mode in MODES
                for trial in range(5) for sample in range(80)}
    try:
        actual = {(r['mode'], r['trial'], r['sample']) for r in rows}
        if len(rows) != len(expected) or actual != expected:
            return False
        for row in rows:
            if any(not isinstance(row[k], int) or row[k] < 0 for k in COUNTS):
                return False
            if any(not math.isfinite(row[k]) or row[k] < 0
                   for k in ('input_ms', 'frame_ms')):
                return False
            if row['binding_calls'] != row['retained_bindings'] + row['binding_rebuilds']:
                return False
            if row['callbacks'] == 0 or row['binding_calls'] > row['callbacks']:
                return False
            if row['ordinary_requests'] > row['callbacks']:
                return False
            if row['ordinary_requests'] != sum(
                    c['request'] == 'ordinary' for c in row['causes']):
                return False
            if any(c['request'] not in ('ordinary', 'bindings')
                   or c['binding_mode'] not in range(-1, 5)
                   or not isinstance(c['node'], int) or c['node'] < -2
                   or any(not isinstance(c[k], str) for k in ('id', 'tag', 'classes'))
                   for c in row['causes']):
                return False
            if row['callback_result'] not in range(5) or row['frame_result'] not in range(3):
                return False
            if row['pending_after_input'] not in (0, 1) or row['deadline_due'] not in (0, 1):
                return False
        return True
    except (KeyError, TypeError, ValueError):
        return False


def summarize(rows):
    result = []
    for mode in MODES:
        selected = [r for r in rows if r['mode'] == mode]
        slow = [r for r in selected if r['input_ms'] + r['frame_ms'] > 1000 / 60]
        # Categories overlap deliberately: one frame may attempt retention then rebuild.
        result.append(dict(mode=mode, samples=len(selected), slow_samples=len(slow),
            threshold_ms=1000 / 60,
            slow_with_tree=sum(r['input_trees'] + r['frame_trees'] > 0 for r in slow),
            slow_with_retained_bindings=sum(r['retained_bindings'] > 0 for r in slow),
            slow_with_binding_rebuild=sum(r['binding_rebuilds'] > 0 for r in slow),
            slow_with_ordinary_request=sum(r['ordinary_requests'] > 0 for r in slow),
            slow_without_tree=sum(r['input_trees'] + r['frame_trees'] == 0 for r in slow),
            **{k: sum(r[k] for r in selected) for k in COUNTS}))
    return result
