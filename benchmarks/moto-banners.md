# Native Practice banners on Moto e6 play

Run from Breeze. Use the ARMv7 offline `xyz.waozi.inbx` timing build in
[the benchmark guide](README.md) with input and frame timing enabled. The
Android wrapper writes `build/breeze-timing.apk` and shares staging with
other Android builds. Coordinate the build window before starting it.

```sh
python3 -B benchmarks/check-moto-banners.py
python3 -B benchmarks/moto-banners.py build/moto-banners-run
```

Use a fresh output directory. The driver waits up to ten minutes for the
Moto lock, checks the device and package, verifies the installed APK hash,
and removes the test package on exit. It saves `identity.json` and
`banners.json` without snapshots of the screen. The test checks the local
Entity theme in the guest database including its write-ahead log. Each
mode covers a full loop through Meditation and Workout. Yoga and Tai Chi
have one card each, so swiping must keep the selection. Their tab changes
are timed separately. No new selection is required on the initial launch.

* Each idle sample spans three one-second sleeps plus SurfaceFlinger queries.
  `snapshot_elapsed_s` includes ADB overhead. Idle means no input while the
  banner remains visible. Total process PSS in KiB is sampled after each
  idle window, outside timing. These snapshots do not establish peak memory.
* Active windows start at native swipe down or the upper bound of tap time
  and end 500 ms after the upper bound of release. `longest_silence_ms`
  includes both edges. Presentation intervals require both timestamps
  inside the window. A gap over 1.5 reported refresh periods counts as jank.
  Percentiles use nearest rank. Empty intervals have no jank percentage.
* `render_swap` measures successful native frames from render start through
  swap return. `three_draws` records populated draws, dimensions and mesh
  counts. Neither establishes which pixels were displayed. The first fresh
  presentation requires a ready fence at or after native down. An ongoing
  animation can supply it. Input-to-swap starts at release, and the next
  presentation after that swap can still be an older queued buffer.
  Unassociated releases remain unassociated.

`python3 -B benchmarks/moto-banner-report.py build/moto-banners-run/banners.json`
recomputes the tables. Each timing cell gives p50 / p95 / worst in ms. The
banner updates at most 24 times a second, so a gap above 1.5 refresh periods
can be intentional during hands-off animation. A separate rest sample on
Workout Custom follows 31 extra seconds without input, beyond the banner's
30-second pause threshold. The following swipe includes waking the scene.

## Moto e6 play, December 27–28, 2026

[Raw observations](moto-banners-265.json) cover one offline, debug-signed
ARMv7 AOT run with input and frame timing. Practice `9c38f957`, Three
`4175984`, SDK checkout `2a28c1db` at build request. Breeze was being
committed during staging as `5d76eee60`. Identify the measured APK and ZX
by their recorded SHA-256 digests. The disposable package used code 265
and label 2.6.5-timing. SurfaceFlinger reported a 17.129153 ms period.
The test verified the installed APK digest and both theme writes. Each
card was swiped once per mode. One gesture per condition cannot establish
repeatability. No comparison build was run.

The day-to-night tap on Wim Hof spent 570 ms of CPU time in dispatch. The
night-to-day tap on Workout spent 657 ms there, then took another 565 ms
from scene submission to swap start. The EGL swap itself took just 3.6 ms
on that second tap. The controls were exercised on different cards and in
fixed order, so the two timings cannot isolate a theme-specific cost.

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 103.9 / 156.0 / 190.6 | 269/269 (100.0%) | 114.6 / 142.9 / 171.2 | 269 | — |
| both swipe | 86.6 / 225.1 / 294.4 | 56/83 (67.5%) | 79.9 / 250.3 / 292.1 | 134 | 165.0 / 378.9 / 378.9 |
| both tab | 86.6 / 138.5 / 138.5 | 12/15 (80.0%) | 89.7 / 134.1 / 134.1 | 15 | — |
| both rest | — | — | — | 0 | — |
| day idle | 121.2 / 173.2 / 173.2 | 102/102 (100.0%) | 122.9 / 151.7 / 171.2 | 102 | — |
| day swipe | 104.0 / 225.1 / 225.1 | 29/33 (87.9%) | 102.4 / 223.7 / 292.1 | 61 | 287.1 / 339.4 / 339.4 |
| day tab | 86.6 / 121.3 / 121.3 | 8/11 (72.7%) | 90.3 / 134.1 / 134.1 | 10 | — |
| day rest | — | — | — | 0 | — |
| night idle | 86.7 / 155.9 / 190.6 | 167/167 (100.0%) | 95.9 / 137.9 / 153.9 | 167 | — |
| night swipe | 51.9 / 242.4 / 294.4 | 27/50 (54.0%) | 62.4 / 250.3 / 286.9 | 73 | 131.6 / 378.9 / 378.9 |
| night tab | 86.6 / 138.5 / 138.5 | 4/4 (100.0%) | 85.2 / 113.3 / 113.3 | 5 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.3 / 69.4 / 69.4 | 3/3 (100.0%) | 64.1 / 64.4 / 64.4 | 2 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 47 | 69.3 / 69.3 / 138.6 | 484.8 | 17.4 / 86.6 / 86.6 | 318.9 | 52.092 |
| night meditation | 22 | 103.9 / 138.5 / 138.6 | 444.0 | 17.3 / 242.5 / 242.5 | 242.5 | 203.451 |
| night patterns | 0 | — | 391.7 | 86.4 / 104.0 / 104.0 | 378.9 | 378.871 |
| night astral_projection | 0 | — | 386.0 | 86.7 / 225.2 / 225.2 | 225.2 | 131.637 |
| night sunsalutation | 0 | — | 374.0 | 155.9 / 242.4 / 242.4 | 242.4 | 240.66 |
| night taichi | 36 | 86.6 / 104.0 / 104.1 | 466.0 | 86.6 / 207.9 / 207.9 | 207.9 | 76.696 |
| night workout | 25 | 121.3 / 156.1 / 190.6 | 526.5 | 155.9 / 225.1 / 225.1 | 225.1 | 22.505 |
| night workout-short | 26 | 121.2 / 173.2 / 173.4 | 645.8 | 155.9 / 294.4 / 294.4 | 294.4 | 55.297 |
| night workout-custom | 17 | 138.5 / 173.2 / 173.2 | 695.8 | 17.3 / 138.6 / 138.6 | 316.6 | 316.567 |
| day whm | 0 | — | 538.8 | 138.6 / 190.6 / 190.6 | 287.1 | 287.06 |
| day meditation | 0 | — | 480.6 | 103.9 / 155.8 / 155.8 | 339.4 | 339.415 |
| day patterns | 0 | — | 474.8 | 34.6 / 155.9 / 155.9 | 334.6 | 334.6 |
| day astral_projection | 0 | — | 467.4 | 86.5 / 225.1 / 225.1 | 225.1 | 165.003 |
| day sunsalutation | 0 | — | 457.6 | 121.2 / 207.8 / 207.8 | 289.6 | 289.58 |
| day taichi | 36 | 86.7 / 104.0 / 104.0 | 474.9 | 103.9 / 190.5 / 190.5 | 190.5 | 105.539 |
| day workout | 26 | 121.2 / 173.2 / 173.2 | 582.0 | 103.9 / 225.1 / 225.1 | 225.1 | 112.555 |
| day workout-short | 25 | 121.3 / 173.2 / 173.2 | 654.6 | 173.2 / 225.1 / 225.1 | 225.1 | 52.981 |
| day workout-custom | 19 | 121.2 / 156.1 / 156.1 | 546.4 | 121.2 / 121.3 / 121.3 | 303.9 | 303.867 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 569.5 | 575.6 | 722.7–724.7 | 814.0–816.0 |
| night/tab/sunsalutation | 164.3 | 169.2 | 328.0–330.0 | 457.6–459.6 |
| night/tab/taichi | 274.2 | 275.8 | 620.6–622.6 | 642.4–644.4 |
| night/tab/workout | 168.2 | 171.5 | 280.4–282.4 | 417.4–419.4 |
| toggle-1 | 656.9 | 665.7 | 1297.1–1299.1 | 1416.2–1418.2 |
| day/tab/whm | 204.8 | 208.6 | 409.1–411.1 | 529.5–531.5 |
| day/tab/sunsalutation | 155.3 | 155.3 | 338.0–340.0 | 473.8–475.8 |
| day/tab/taichi | 173.4 | 178.3 | 351.2–353.2 | 367.3–369.3 |
| day/tab/workout | 66.5 | 71.8 | 207.2–209.2 | 215.8–217.8 |

PSS started at 442.2 MiB, reached 695.8 MiB in samples and ended at 549.3 MiB.

All 18 swipes left the expected selection. Eight hands-off samples had no
new presentations within the observation period, before the scheduled rest.
Those windows contribute no intervals to the pooled percentiles. Both
post-timeout checks had zero presentations. The longest silence within a
swipe window was 379 ms on Patterns at night. Native render-through-swap
p95 during swipes reached 250 ms. These data cannot split GPU execution,
CPU rendering and queue waits. The two single-card tabs have no slide to
advance, so their swipes measure response with the same card selected.
The driver verified removal of the test APK after the run.
