"""Separate UI, background shader work and presentation gaps in a Moto touch trace."""
import argparse
import json
from pathlib import Path
import re


def texture_work(events, begin, end):
    """Union recorded intervals within the wait, including overlapping workers."""
    if events is None:
        return None
    intervals = []
    counts = dict(decode=0, upload=0)
    for line in events:
        stage = line.split()[0].removeprefix('stage=')
        if stage not in counts:
            continue
        start, stop = map(int, re.search(r'\bstart=(\d+) end=(\d+)', line).groups())
        start, stop = max(start, begin), min(stop, end)
        if start < stop:
            counts[stage] += 1
            intervals.append((start, stop))
    covered, cursor = 0, begin
    for start, stop in sorted(intervals):
        covered += max(0, stop - max(start, cursor))
        cursor = max(cursor, stop)
    return dict(**counts, covered_ms=round(covered / 1e6, 2))


def pose_render_work(sample, submitted, draw, swap_end):
    """Match the displayed capture to its pickup, excluding superseded captures."""
    captures = {key for key, swap, display in sample.get('displays_ns', [])
                if swap == swap_end and display > 0}
    regions = sample.get('draw_regions_ns', [])
    if len(captures) != 1 or len(regions) != 1:
        return None
    begin, end = regions[0]
    pickups = [taken for key, queued, outcome, taken in sample.get('queue_ns', [])
               if key in captures and outcome == 'taken' and submitted <= queued <= taken]
    if len(pickups) != 1 or not pickups[0] <= begin <= draw <= end <= swap_end:
        return None
    taken = pickups[0]
    return dict(submit_to_pickup_ms=round((taken - submitted) / 1e6, 3),
                pickup_to_regions_ms=round((begin - taken) / 1e6, 3),
                regions_to_pose_draw_ms=round((draw - begin) / 1e6, 3))


def stages(sample):
    event, = sample['events']
    lower, upper = event['event_monotonic_bounds_ns']
    draw = int(re.match(r'draw=(\d+) ', sample['draw'])[1])
    if draw <= upper:
        raise ValueError('Cannot establish that the draw followed the tap')

    def containing_swap(start, stop):
        return [end for begin, end in sample['swaps_ns'] if begin <= start <= stop <= end]

    def display_bounds(end, origin):
        displays = {at for _, swap, at in sample.get('displays_ns', [])
                    if swap == end and at > 0}
        return bounds(displays.pop(), *origin) if len(displays) == 1 else None

    swap_end, = containing_swap(draw, draw)
    # Android records the input swap return just before recording ZX_FRAME.
    # Require both timestamps of the input swap to lie inside a single frame.
    def input_swap(action):
        if not action:
            return None
        origin = action['event_monotonic_bounds_ns']
        scene = action.get('first_scene') or {}
        start, stop = scene.get('swap_start_ns'), scene.get('swap_end_ns')
        if start and stop and origin[1] < start <= stop and stop == action.get('first_swap_ns'):
            matches = containing_swap(start, stop)
            if len(matches) == 1:
                return matches[0]
        return None

    def input_display(action):
        end = input_swap(action)
        return display_bounds(end, action['event_monotonic_bounds_ns']) if end else None

    # An earlier controls-only scene has its own submit time. Only split the
    # wait at submission when the input and the pose share the same frame.
    submitted = (event.get('first_scene') or {}).get('submitted_ns')
    submit_to_draw = None
    render_work = None
    if submitted and upper <= submitted <= draw and input_swap(event) == swap_end:
        submit_to_draw = round((draw - submitted) / 1e6, 2)
        render_work = pose_render_work(sample, submitted, draw, swap_end)

    # Only the phase containing the displayed pose belongs to this split.
    # Keep the pre-marker components above additive to submit_to_pose_draw_ms.
    remaining_draw = None
    if render_work is not None:
        (_, region_end), = sample['draw_regions_ns']
        remaining_draw = round((region_end - draw) / 1e6, 3)

    selection = sample.get('selection')
    links = []
    for worker in sample['shaders']:
        start = worker['start_ms'] * 1e6
        stop = start + worker['duration_ms'] * 1e6
        if upper <= start < draw:
            links.append(dict(
                start_ms=bounds(start, lower, upper),
                completed_swaps=sum(start <= end < stop for _, end in sample['swaps_ns']),
                end_to_draw_ms=round((draw - stop) / 1e6, 2)))
    # UI spans can overlap each other and worker activity. Never sum the spans.
    tree = max((s['end_ms'] - s['start_ms'] for s in sample['ui_work']
                if s['phase'] == 'tree' and s['start_ms'] >= (upper - lower) / 1e6
                and s['end_ms'] <= (draw - lower) / 1e6), default=None)
    times = sorted(set(sample['presentation_ns']))
    # Bound silence even if no frame landed before draw. A presentation
    # inside the input uncertainty interval may have followed the tap.
    before_draw = [t for t in times if upper < t < draw]
    startup = [upper, *before_draw, draw]
    deadline = swap_end + 2_000_000_000
    after = [t for t in times if swap_end <= t <= deadline]
    complete = bool(times and times[-1] >= deadline)
    # Include stalls crossing either boundary, clipped to the observed window.
    observed = deadline if complete else (after[-1] if after else swap_end)
    window = [swap_end, *after, observed]
    # A draw and a swap are not presentations. Splitting a gap there can
    # hide the longest freeze while the runner takes over from the banner.
    continuous = [upper, *(t for t in times if upper < t < observed), observed]
    return dict(texture_work_before_draw=texture_work(sample.get('model_events'), upper, draw),
                dispatch_cpu_ms=round(event['dispatch_cpu_ms'], 2),
                longest_tree_ms=round(tree, 2) if tree is not None else None,
                workers=links, draw_ms=bounds(draw, lower, upper),
                submit_to_pose_draw_ms=submit_to_draw, pose_render_work=render_work,
                pose_draw_to_regions_end_ms=remaining_draw,
                swap_ms=bounds(swap_end, lower, upper),
                pose_display_ms=display_bounds(swap_end, (lower, upper)),
                first_scene_display_ms=input_display(event),
                tab_scene_display_ms=input_display(selection),
                tab_to_pose_ms=display_bounds(swap_end, selection['event_monotonic_bounds_ns'])
                if selection else None,
                dispatch_start_ms=bounds(event['dispatch_start_ns'], lower, upper)
                if event.get('dispatch_start_ns') else None,
                pre_draw_gap_ms=largest_gap(t for t in times if upper <= t <= draw),
                pre_draw_silence_ms=largest_gap(startup),
                first_presentation_after_input_ms=bounds(before_draw[0], lower, upper) if before_draw else None,
                post_swap_gap_ms=largest_gap(after),
                full_two_seconds=complete,
                input_through_observation_gap_ms=largest_gap(continuous),
                longest_observed_silence_ms=largest_gap(window) if observed > swap_end else None,
                observed_after_swap_ms=round((observed - swap_end) / 1e6, 2) if observed > swap_end else None)


def bounds(stamp, lower, upper):
    return [round((stamp - bound) / 1e6, 2) for bound in (upper, lower)]


def largest_gap(times):
    times = list(times)
    return max((round((b - a) / 1e6, 2) for a, b in zip(times, times[1:])), default=None)


def starts(data):
    for label, sample in data.get('samples', data).items():
        if label.startswith('guide-') and 'samples' in sample:
            for name, trial in starts(sample):
                yield f'{label}/{name}', trial
        elif label.startswith('guide-') and 'sample' in sample:
            yield label, sample['sample']
        elif label.startswith('start-'):
            yield label, sample


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trace', type=Path, nargs='?', default=Path(__file__).with_name('moto-practice-touch.json'))
    data = json.loads(parser.parse_args().trace.read_text())
    trials = list(starts(data))
    if not trials:
        parser.error('No Yoga starts in trace')
    for label, sample in trials:
        print(label, json.dumps(stages(sample)))
