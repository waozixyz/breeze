"""Check overlapping SurfaceFlinger snapshots and the post-swap window offline."""
import runpy

merge = runpy.run_path('benchmarks/moto-practice-touch.py')['merge_reports']
stages = runpy.run_path('benchmarks/moto-practice-stages.py')['stages']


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
print('PASS overlapping snapshots, lost history, incomplete and boundary-crossing stalls')
