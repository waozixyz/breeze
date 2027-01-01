"""Offline checks of moto-short-workouts.py: python3 -B benchmarks/moto-short-workouts-test.py"""
import json
from pathlib import Path
import runpy
import unittest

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
        self.assertEqual(script['opening'](times, times[5]),
                         dict(gaps_ms=[104, 121], longest_ms=121, total_ms=242))

    def test_opening_ignores_what_came_before(self):
        times = stamps(1500, 90, *[17] * 60, 52, 1200)
        self.assertEqual(script['opening'](times, times[2])['gaps_ms'], [52])
        self.assertEqual(script['opening'](stamps(*[17] * 60, 1200), 0),
                         dict(gaps_ms=[], longest_ms=0, total_ms=0))

    def test_opening_needs_rest(self):
        with self.assertRaisesRegex(ValueError, 'rest'):
            script['opening'](stamps(*[17] * 60), 0)

    def test_lost_history(self):
        reports = [{1, 2}, {2, 3}, {3}, {5, 6}]
        frames = script['Frames'](lambda: reports.pop(0))
        for _ in range(3):
            frames.update()
        self.assertEqual(frames.all, {1, 2, 3})
        with self.assertRaisesRegex(ValueError, 'history lost'):
            frames.update()

    def test_kept(self):
        habits = json.dumps(dict(records=json.dumps(dict(habits=[1], days=[1, 2]))))
        old = json.dumps(dict(version=1, lists=[dict(tasks=[dict(id='a'), dict(id='a')])]))
        new = json.dumps(dict(version=2, lists=[1], tasks=[dict(id='a'), dict(id='b')]))
        self.assertEqual(script['kept'](habits, old), dict(habits=1, days=2, lists=1, tasks=2, task_ids=1))
        self.assertEqual(script['kept'](habits, new), dict(habits=1, days=2, lists=1, tasks=2, task_ids=2))


if __name__ == '__main__':
    unittest.main()
