"""Offline checks of moto-short-workouts.py: python3 -B benchmarks/moto-short-workouts-test.py"""
import json
from pathlib import Path
import runpy
import sys
import unittest

sys.path.insert(0, str(Path(__file__).parent))
touch = runpy.run_path(str(Path(__file__).with_name('moto-practice-touch.py')))
script = runpy.run_path(str(Path(__file__).with_name('moto-short-workouts.py')))


def stamps(*gaps):
    """Presentation times in ns with GAPS in ms between them."""
    times = [1_000_000_000]
    for gap in gaps:
        times.append(times[-1] + int(gap * 1e6))
    return times


class ShortWorkouts(unittest.TestCase):
    def test_opening(self):
        times = stamps(*[17] * 60, 104, 17, 121, 1400, 156, 24000)
        self.assertEqual(script['opening'](times, times[5], 0),
                         dict(later_frames=3, gaps_ms=[104, 121], longest_ms=121, total_ms=242))

    def test_opening_ignores_what_came_before(self):
        times = stamps(1500, 90, *[17] * 60, 52, 1200)
        self.assertEqual(script['opening'](times, times[2], 0)['gaps_ms'], [52])
        self.assertEqual(script['opening'](stamps(*[17] * 60, 1200), 0, 0),
                         dict(later_frames=1, gaps_ms=[], longest_ms=0, total_ms=0))

    def test_opening_needs_rest(self):
        with self.assertRaisesRegex(ValueError, 'rest'):
            script['opening'](stamps(*[17] * 60), 0, 400)

    def test_opening_that_nothing_follows(self):
        self.assertEqual(script['opening'](stamps(*[17] * 60, 104, 52), 0, 20000),
                         dict(later_frames=0, gaps_ms=[104, 52], longest_ms=104, total_ms=156))

    def test_gap_work_and_playback(self):
        # Two 100 ms gaps with different causes. Ignore late frames and
        # nested work, including a collection that overlaps the capture.
        times = stamps(85, 50, 51, *[17] * 40, 100, 100, 1300, 55)
        start = (times[-5] - times[1]) / 1e6
        spans = [dict(phase=phase, start_ms=start + a, end_ms=start + b)
                 for phase, a, b in [('tree', 0, 30), ('frame', -10, 40), ('capture', 30, 50),
                                     ('collection-mark', 45, 55), ('submit', 90, 105),
                                     ('frame', 180, 230), ('frame', 300, 400)]]
        measured = script['opening'](times, times[1], 0, spans)
        self.assertEqual(measured['playback'], dict(intervals=13, over_50_ms=1, longest_ms=51))
        self.assertEqual(measured['gap_work'], [dict(logged_ms=65, outside_ms=35),
                                                dict(logged_ms=25, outside_ms=75)])
        self.assertEqual(measured['later_frames'], 2)
        short = script['opening'](stamps(100), 1_000_000_000, 1500, [])
        self.assertIsNone(short['playback']['longest_ms'])
        self.assertEqual(short['gap_work'], [dict(logged_ms=0, outside_ms=100)])

    def test_idle_runtime_frames(self):
        spans = touch['moto']['work_spans']
        last = 1_000_000_000
        log = '\n'.join(f'ZX_UI_WORK\t{phase}\t{start}\t{start + 2_000_000}' for phase, start in [
            ('frame', last), ('frame', 3_000_000_000), ('callbacks', 3_000_000_000),
            ('frame', 6_900_000_000), ('frame', 7_000_000_000)])
        self.assertIsNone(script['idle_work'](spans, log, last, 5999))
        self.assertEqual(script['idle_work'](spans, log, last, 6000), dict(frames=2, work_ms=4))

    def test_lost_history(self):
        reports = [{1, 2}, {2, 3}, {3}, {5, 6}]
        frames = script['Frames'](lambda: reports.pop(0))
        for _ in range(3):
            frames.update()
        self.assertEqual(frames.all, {1, 2, 3})
        with self.assertRaisesRegex(ValueError, 'history lost'):
            frames.update()

    def test_saved_workouts(self):
        def rows(*sessions):
            return json.dumps(dict(rows={'$' + name: dict(
                id=name, collection='private.inbe.v1.sessions', deleted_at=0, document=json.dumps(dict(
                    id=name, activity=6, started_at=at, details=dict(item=item, duration_seconds=seconds))))
                for name, at, item, seconds in sessions}))
        check, first = touch['short_workouts'], ('a', 1, 'workout_full', 145)
        saved = check(rows(first), {}, 'workout_full')
        self.assertEqual(len(check(rows(first, ('b', 2, 'workout_full', 103)), saved, 'workout_full')), 2)
        self.assertEqual(len(check(rows(('c', 1, 'workout_short', 60)), {})), 1)
        full = rows(('c', 1, 'workout_short', 180))
        self.assertEqual(check(full, {}, expected_seconds=180), {'c': 1})
        with self.assertRaisesRegex(ValueError, '180 seconds'):
            check(rows(('c', 1, 'workout_short', 179)), {}, expected_seconds=180)
        for wrong in (('a', 1, 'workout_short', 145), ('a', 1, 'workout_full', 59)):
            with self.assertRaises(ValueError):
                check(rows(wrong), {}, 'workout_full')
        with self.assertRaises(ValueError):
            check(rows(first), saved, 'workout_full')

    def test_kept(self):
        habits = json.dumps(dict(records=json.dumps(dict(habits=[1], days=[1, 2]))))
        old = json.dumps(dict(version=1, lists=[dict(tasks=[dict(id='a'), dict(id='a')])]))
        new = json.dumps(dict(version=2, lists=[1], tasks=[dict(id='a'), dict(id='b')]))
        self.assertEqual(script['kept'](habits, old), dict(habits=1, days=2, lists=1, tasks=2, task_ids=1))
        self.assertEqual(script['kept'](habits, new), dict(habits=1, days=2, lists=1, tasks=2, task_ids=2))


if __name__ == '__main__':
    unittest.main()
