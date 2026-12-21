"""Validate and summarize observed instrumented input rows; never infer causes."""
import math
import statistics

MODES = ('diary', 'floating_ticking', 'floating_paused')
COUNTS = ('input_trees', 'frame_trees', 'binding_calls', 'retained_bindings',
          'binding_rebuilds', 'callbacks', 'ordinary_requests')


def valid_calibration(data):
    return isinstance(data, dict) and all(
        type(data.get(key)) is int and data[key] > 0
        for key in ('forced_tree_refreshes', 'layouts', 'controls', 'submissions'))


def valid_phases(row, stage):
    phases = row.get(stage + '_phases')
    trees = row[stage + '_trees']
    bindings = row['binding_calls'] if stage == 'frame' else 0
    if phases is None:
        return stage + '_phases' not in row and not (trees or bindings)
    if not isinstance(phases, dict):
        return False
    if any(type(phases[k]) is not int or phases[k] < 0
           for k in ('layouts', 'controls', 'submissions')):
        return False
    if phases['controls'] and not phases['layouts']:
        return False
    times = [phases[k] for k in ('tree_ms', 'bindings_ms', 'layout_ms', 'submit_ms')]
    if any(type(t) not in (float, int) or not math.isfinite(t) or t < 0 for t in times):
        return False
    # Each inclusive duration must fit within its own input or frame span.
    # Never assign unobserved time to the rendering backend.
    if max(times) > row[stage + '_ms'] + 0.000002:
        return False
    return ((trees > 0) == (phases['tree_ms'] > 0)
            and (bindings > 0) == (phases['bindings_ms'] > 0)
            and (not phases['submissions'] or phases['submit_ms'] > 0)
            and bool(phases['layouts']) == (phases['layout_ms'] > 0))


def validate(rows, *, require_phases=False):
    expected = {(mode, trial, sample) for mode in MODES
                for trial in range(5) for sample in range(80)}
    try:
        actual = {(r['mode'], r['trial'], r['sample']) for r in rows}
        if len(rows) != len(expected) or actual != expected:
            return False
        measured = require_phases or any('input_phases' in r or 'frame_phases' in r for r in rows)
        for row in rows:
            if require_phases and ('input_phases' not in row or 'frame_phases' not in row):
                return False
            if measured and not all(valid_phases(row, stage) for stage in ('input', 'frame')):
                return False
            if any(type(row[k]) is not int or row[k] < 0 for k in COUNTS):
                return False
            if any(type(row[k]) not in (float, int) or not math.isfinite(row[k]) or row[k] < 0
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
    except (KeyError, TypeError, ValueError, OverflowError):
        return False


def summarize_phases(rows):
    """Medians of inclusive spans, once per matching stage, never per invocation."""
    result = {}
    for stage, condition in (('input', 'input_trees'), ('frame', 'retained_bindings')):
        selected = [r for r in rows if r[condition]]
        if not selected:
            result[condition] = {'samples': 0}
            continue
        parts = [r[stage + '_phases'] for r in selected]
        result[condition] = dict(samples=len(selected),
            elapsed_ms=statistics.median(r[stage + '_ms'] for r in selected),
            **{k: statistics.median(p[k] for p in parts) for k in (
                'tree_ms', 'bindings_ms', 'layout_ms', 'submit_ms',
                'layouts', 'controls', 'submissions')})
    return result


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
