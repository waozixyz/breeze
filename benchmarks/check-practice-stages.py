"""Check overlapping SurfaceFlinger snapshots and the post-swap window offline."""
import json
import runpy
import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory

probe = runpy.run_path('benchmarks/moto-practice-touch.py')


def workout(key, start, duration=105):
    session = dict(id=key, activity=6, started_at=start,
                   details=dict(item='workout_short', duration_seconds=duration))
    return dict(id=key, collection='private.inbe.v1.sessions', deleted_at=0,
                document=json.dumps(session))


def check_history(rows, previous):
    return probe['short_workouts'](json.dumps({'rows': rows}).encode(), previous)


one = workout('a', '2027-01-01T10:00:00Z')
two = workout('b', '2027-01-01T10:02:00Z')
previous = check_history({'$a': one}, {})
assert set(check_history({'$a': one, '$b': two}, previous)) == {'a', 'b'}
for rows in ({}, {'$a': one}, {'$a': one, '$b': dict(two, deleted_at=1)},
             {'$a': one, '$b': workout('b', '2027-01-01T10:02:00Z', 59)},
             {'$a': one, '$b': dict(two, document=one['document'])},
             {'$a': one, '$b': workout('b', previous['a'])},
             {'$c': workout('c', '2027-01-01T10:04:00Z'), '$b': two},
             {'$a': one, '$b': two, '$c': workout('c', '2027-01-01T10:04:00Z')}):
    try:
        check_history(rows, previous)
    except ValueError:
        continue
    raise AssertionError('Accepted missing, deleted, replaced or duplicate workout')
print('PASS short workouts accumulate exactly once in guest history')

merge = probe['merge_reports']
analysis = runpy.run_path('benchmarks/moto-practice-stages.py')
stages = analysis['stages']
work = analysis['texture_work']
assert work(None, 0, 1) is None
assert work(['stage=decode start=3000000 end=6000000',
             'stage=decode start=0 end=4000000',
             'stage=upload start=8000000 end=12000000',
             'stage=upload start=10000000 end=12000000'], 1000000, 10000000) == {
                 'decode': 2, 'upload': 1, 'covered_ms': 7}

assert probe['process_memory']('VmPeak: 910000 kB\nVmHWM:\t  306260 kB\nVmRSS:   267144 kB') == {
    'peak_rss_kib': 306260, 'rss_kib': 267144}

runner_work = probe['runner_work']
assert runner_work('', 0) == {'early': [], 'steady': {}}
spans = [('tree', -5, 10), ('rebuild-0', 120, 121), ('tree', 180, 216),
         ('frame', 399, 422), ('frame', 400, 404), ('request-layout-28', 401, 402),
         ('frame', 500, 506), ('frame', 2999, 3001)]
raw = '\n'.join(f'ZX_UI_WORK\t{phase}\t{(a+10)*1000000}\t{(b+10)*1000000}'
                for phase, a, b in spans)
record = runner_work(raw, 10_000_000)
assert [item['phase'] for item in record['early']] == ['rebuild-0', 'tree']
assert record['steady'] == {'frame': {'count': 2, 'median_ms': 5},
                            'request-layout-28': {'count': 1, 'median_ms': 1}}

draw = probe['yoga_draw']
log = """draw=100 serial=7 size=664x790 meshes=31
draw=110 serial=8 size=411x515 meshes=52
draw=120 serial=9 size=664x790 meshes=0
draw=130 serial=10 size=664x790 meshes=31"""
assert draw(log, 100)[1] == '130'
assert draw(log, 130) is None
pixel = runpy.run_path('benchmarks/moto-banners.py', init_globals={'PRACTICE_PIXEL': True})
gesture = pixel['moto']['physical_gesture']
assert gesture('swipe 595 515 126 515 245') == 'swipe 892 772 189 772 245'
assert gesture('tap 190 1260') == 'tap 285 1890'
assert probe['moto']['physical_gesture']('tap 190 1260') == 'tap 190 1260'
assert pixel['touch']['yoga_draw'](log, 0) is None
assert pixel['touch']['yoga_draw'](log.replace('664x790', '993x1076'), 100)[1] == '130'


def report(*times):
    return '16666667\n' + ''.join(f'0 {t} {t-1}\n' for t in times)


assert merge(report(10), [report(10, 20, 30), report(30, 40)]) == ([20, 30, 40], [19, 29, 39])
try:
    merge(report(10), [report(10, 20), report(30, 40)])
except ValueError:
    pass
else:
    raise AssertionError('accepted missing history')

sample = dict(events=[dict(event_monotonic_bounds_ns=[1, 2], dispatch_cpu_ms=1)],
              draw='draw=90 serial=1', swaps_ns=[[80, 100]], shaders=[], ui_work=[],
              presentation_ns=[100_000_100, 150_000_100])
partial = stages(sample)
assert not partial['full_two_seconds'] and partial['observed_after_swap_ms'] == 150
assert partial['longest_observed_silence_ms'] == 100
sample['presentation_ns'].append(2_010_000_100)
full = stages(sample)
assert full['full_two_seconds'] and full['observed_after_swap_ms'] == 2000
assert full['longest_observed_silence_ms'] == 1850
early = dict(sample, events=[dict(event_monotonic_bounds_ns=[1_000_000, 3_000_000], dispatch_cpu_ms=1)],
             draw='draw=90000000 serial=1', swaps_ns=[[80_000_000, 100_000_000]])
assert stages(early)['pre_draw_silence_ms'] == 87
assert stages(early)['pose_display_ms'] is None
early['displays_ns'] = [[5, 99_999_999, 120_000_000]]
assert stages(early)['pose_display_ms'] is None
early['displays_ns'].append([6, 100_000_000, 130_000_000])
assert stages(early)['pose_display_ms'] == [127, 129]
# Controls can reach the screen before the populated pose. Match the entire
# input swap within a single frame and reject a cross-frame interval.
control = dict(early, swaps_ns=[[5_000_000, 40_000_000], *early['swaps_ns']],
               displays_ns=[[4, 40_000_000, 60_000_000], *early['displays_ns']])
scene = dict(swap_start_ns=32_000_000, swap_end_ns=39_999_000)
control['events'] = [dict(early['events'][0], first_scene=scene,
                          first_swap_ns=39_999_000, dispatch_start_ns=4_000_000)]
assert stages(control)['dispatch_start_ms'] == [1, 3]
assert stages(control)['first_scene_display_ms'] == [57, 59]
assert stages(control)['pose_display_ms'] == [127, 129]
scene['submitted_ns'] = 8_000_000
assert stages(control)['submit_to_pose_draw_ms'] is None
same = dict(early, events=[dict(early['events'][0], first_swap_ns=99_999_000,
            first_scene=dict(submitted_ns=73_000_000, swap_start_ns=95_000_000, swap_end_ns=99_999_000))])
assert stages(same)['submit_to_pose_draw_ms'] == 17
same['events'][0]['first_scene']['submitted_ns'] = 91_000_000
assert stages(same)['submit_to_pose_draw_ms'] is None
# A tab tap has a different clock origin from Start. Older captures omit
# the tab frame and immediate Start may supersede it entirely.
paired = dict(control, selection=dict(event_monotonic_bounds_ns=[100_000, 200_000],
              first_scene=dict(swap_start_ns=300_000, swap_end_ns=400_000), first_swap_ns=400_000),
              displays_ns=[[3, 410_000, 950_000], *control['displays_ns']])
assert stages(paired)['tab_scene_display_ms'] is None
assert stages(paired)['tab_to_pose_ms'] == [129.8, 129.9]
paired['swaps_ns'] = [[250_000, 410_000], *control['swaps_ns']]
assert stages(paired)['tab_scene_display_ms'] == [.75, .85]
assert stages(paired)['first_scene_display_ms'] == [57, 59]
paired['displays_ns'].append([7, 410_000, 960_000])
assert stages(paired)['tab_scene_display_ms'] is None
scene['swap_start_ns'] = 4_999_999
assert stages(control)['first_scene_display_ms'] is None
early['displays_ns'].append([7, 100_000_000, 140_000_000])
assert stages(early)['pose_display_ms'] is None
early['presentation_ns'] = [2_000_000, 13_000_000, 24_000_000, 150_000_000]
assert stages(early)['pre_draw_gap_ms'] == 11
assert stages(early)['pre_draw_silence_ms'] == 66
assert stages(early)['first_presentation_after_input_ms'] == [10, 12]
assert stages(early)['input_through_observation_gap_ms'] == 126
print('PASS overlapping snapshots, lost history, incomplete and boundary-crossing stalls')

# The guest reads scoped values as strings. Verify both the scope and the
# explicitly disabled value, which must differ from the default-on setting.
with sqlite3.connect(':memory:') as db:
    db.deserialize(probe['practice_settings']({'voice_narration_enabled': 0, 'sun_character': 1}))
    rows = {tuple(json.loads(key)): value for key, value in db.execute('SELECT key,text FROM app_state')}
    scope = 'practice.scope:["","","breeze.guest"]'
    assert rows == {(scope, 'voice_narration_enabled'): 'v:0', (scope, 'sun_character'): 'v:1'}
with TemporaryDirectory() as folder:
    root = Path(folder)
    for case in ('touch', 'quiet', 'voice', 'alternate'):
        (root / case).mkdir()
        (root / case / 'identity.json').write_text(json.dumps({'apk_sha256': 'same'}))
        states = [] if case == 'quiet' else ['started']
        (root / case / 'narration.json').write_text(json.dumps({'observations': [{'states': states}]}))
    probe['check_narration'](root)
    (root / 'voice/narration.json').write_text('{"observations": []}')
    try:
        probe['check_narration'](root)
    except RuntimeError:
        pass
    else:
        raise AssertionError('accepted missing positive control')
print('PASS scoped settings and narration comparison controls')

for path in sorted(path for name in ('moto', 'pixel4a')
                   for path in Path('benchmarks').glob(f'{name}-yoga-[0-9]*.json')):
    draw = (pixel['touch'] if path.name.startswith('pixel4a-') else probe)['yoga_draw']
    capture = json.loads(path.read_text())
    samples = capture['samples']
    for i in range(3):
        trial = samples[f'start-{i}']
        assert draw(trial['draw'], trial['events'][0]['event_monotonic_bounds_ns'][1])
        assert stages(trial)['full_two_seconds']
    for name, character in [('quiet', 0), ('voice', 0), ('alternate', 1)]:
        case = capture['narration'][name]
        assert case['identity']['apk_sha256'] == capture['identity']['apk_sha256']
        assert case['character'] == character and case['enabled'] == (name != 'quiet')
        assert draw(case['draw'], 0)
        assert any('started' in row['states'] for row in case['observations']) == case['enabled']
    print('PASS three timed Yoga starts and narration controls for', path.name)

for phone, device in [('moto', probe), ('pixel4a', pixel['touch'])]:
    for path in sorted(Path('benchmarks').glob(f'{phone}-repeat-[0-9]*.json')):
        guides = json.loads(path.read_text())
        trials = dict(analysis['starts'](guides))
        assert set(trials) == {f'guide-{g}/start-{i}' for g in range(2) for i in range(2)}
        if path.name == 'pixel4a-repeat-288.json':
            for key, trial in trials.items():
                work_before_draw = stages(trial)['texture_work_before_draw']
                assert work_before_draw['decode'] == (6 if key.startswith('guide-1/') else 0)
        assert set(guides) == {'guide-0', 'guide-1'}
        assert len({case['identity']['apk_sha256'] for case in guides.values()}) == 1
        for guide, case in guides.items():
            assert guide == 'guide-' + str(case['identity']['requested_character'])
            first, second = [case['samples'][f'start-{i}'] for i in range(2)]
            assert first['presentation_ns'][-1] < second['events'][0]['event_monotonic_bounds_ns'][0]
            for trial in (first, second):
                assert device['yoga_draw'](trial['draw'], trial['events'][0]['event_monotonic_bounds_ns'][1])
                assert stages(trial)['full_two_seconds']
        print('PASS separate initial and repeat Yoga starts for both guides in', path.name)

for phone, device in [('moto', probe), ('pixel4a', pixel['touch'])]:
    for path in sorted(p for mode in ('dwell', 'timed')
                       for p in Path('benchmarks').glob(f'{phone}-{mode}-[0-9]*.json')):
        trials = json.loads(path.read_text())
        assert len(trials) == 8
        assert len({row['identity']['apk_sha256'] for row in trials.values()}) == 1
        for guide in (0, 1):
            for target in (0, 249, 251, 2000):
                row = trials[f'guide-{guide}-{target}']
                assert row['identity']['requested_character'] == guide
                trial = row['sample']
                assert trial['target_ms'] == target
                if '-timed-' in path.name:
                    assert trial['source'] == 'PracticeTaps'
                a, b = trial['selection']['event_monotonic_bounds_ns']
                c, d = trial['events'][0]['event_monotonic_bounds_ns']
                assert a <= b < c <= d
                assert trial['tap_interval_ms'] == [(c-b)/1e6, (d-a)/1e6]
                assert min(trial['presentation_ns']) < c
                assert device['yoga_draw'](trial['draw'], d)
                result = stages(trial)
                assert result['full_two_seconds']
                measured = trial.get('draw_display_ms')
                expected = [round(t, 2) for t in measured] if measured else None
                assert result['pose_display_ms'] == expected
        print('PASS paired Yoga tab and Start timings for both guides in', path.name)

# A small Lumi canvas, an empty banner and a draw outside a swap are insufficient.
sequence = runpy.run_path('benchmarks/practice-startup.py')['sequence']
raw = ('draw=1 serial=1 size=411x515 meshes=52\n'
       'draw=4 serial=2 size=36x36 meshes=18\n'
       'draw=6 serial=3 size=411x515 meshes=0\n'
       'ZX_FRAME\t2\t8\t1\n'
       'draw=11 serial=4 size=411x515 meshes=52\n'
       'ZX_FRAME\t9\t15\t1\n'
       'capture=4 swap=15 display=19\n')
assert sequence(raw, '411x515')['banner_swap_index'] == 1
assert sequence(raw, '393x455')['banner_swap_index'] is None
first = sequence(raw[raw.index('draw=11'):], '411x515')
assert first['banner_swap_index'] == 0 and first['first_display_ns'] == 19
print('PASS first-swap banner, empty draw, viewport and smaller guide separation')

assert first['first_draws'] == [first['banner_draw']]
events = probe['render_events'](
    'capture=7 queued=1 dropped=3\ncapture=8 queued=3 taken=4\n'
    'capture=8 swap=5 display=-1\ncapture=9 swap=7 display=10\n'
    'stage=upload start=2 end=3 more=1\nstage=worker bytes=7 start=9 end=18', 2, 8)
assert events['queue_ns'] == [[7, 1, 'dropped', 3], [8, 3, 'taken', 4]]
assert events['displays_ns'] == [[9, 7, 10]]
assert events['model_events'] == ['stage=upload start=2 end=3 more=1']

neighbor = raw.replace('meshes=0', 'meshes=35')
assert sequence(neighbor, '411x515', 52)['banner_swap_index'] == 1
assert sequence(neighbor, '411x515', 30)['banner_swap_index'] is None

# Swap return and screen presentation can have different delays.
assert first['banner_display_delay_ms'] == 0
assert sequence(raw, '411x515')['banner_display_delay_ms'] is None
both = raw + 'capture=1 swap=8 display=10\ncapture=2 swap=8 display=10\n'
assert sequence(both, '411x515')['banner_display_delay_ms'] == 9 / 1e6
conflict = sequence(both + 'capture=5 swap=15 display=20\n', '411x515')
assert conflict['banner_display_ns'] is None and conflict['banner_display_delay_ms'] is None
assert sequence(raw + 'capture=1 swap=8 display=0\n', '411x515')['first_display_ns'] is None
