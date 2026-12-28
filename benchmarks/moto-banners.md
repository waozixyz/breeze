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
recomputes the tables. Each timing cell gives p50 / p95 / worst in ms. In build 265 the
banner updated at most 24 times a second, so a gap above 1.5 refresh periods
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

## Build 268 on December 28

[Raw measurements](moto-banners-268.json) cover the 47 windows on the same
physical Moto with an offline ARMv7 AOT timing build. Practice `108cb0d1`
uses a logical-pixel render target and refreshes on each animation tick.
Three `c413dcab` and the SDK pixel-ratio implementation `c6126463` provide
that target. This build preceded the native finger tracking change. The
measured targets were 411 × 515, or 411 × 551 for Yoga.
The renderer shades four samples per target pixel. Controls stay at display
resolution. Presented fps counts intervals divided by the time between the
first and last presentations in each hands-off sample. UI frame work gives
p50 / p95 / worst wall times in ms for complete logged frame spans, excluding
GPU work. Render and UI spans overlap and must not be added.

All 18 gestures selected the expected card. Across these trials the median
down-to-fresh interval decreased from 165.0 to 47.2 ms versus 265. Swipe
presentation gaps decreased from 86.6 to 34.6 ms at the median. The worst
gap rose from 294.4 to 311.7 ms. The animation still misses most refreshes.
Both intentional rest windows were quiet. An earlier build 267 run ended
when logcat evicted part of an old dispatch. Its incomplete records are
excluded from the tables.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 24.7 | 77/77 | 34.6 / 37.1 / 44.1 | 411x515 |
| night meditation | 17.2 | 54/54 | 38.6 / 43.3 / 46.7 | 411x515 |
| night patterns | 25.5 | 77/80 | 30.8 / 33.0 / 101.5 | 411x515 |
| night astral_projection | 24.8 | 79/79 | 15.4 / 17.2 / 26.9 | 411x515 |
| night sunsalutation | 18.2 | 57/57 | 37.4 / 43.5 / 103.6 | 411x551 |
| night taichi | 19.7 | 61/61 | 33.3 / 35.7 / 103.0 | 411x515 |
| night workout | 16.1 | 50/50 | 37.9 / 43.6 / 125.4 | 411x515 |
| night workout-short | 14.6 | 45/45 | 37.7 / 42.5 / 118.7 | 411x515 |
| night workout-custom | 14.7 | 46/46 | 37.9 / 43.0 / 115.1 | 411x515 |
| day whm | 18.9 | 59/59 | 33.7 / 37.4 / 92.7 | 411x515 |
| day meditation | 15.7 | 48/48 | 39.0 / 40.8 / 45.5 | 411x515 |
| day patterns | 14.6 | 48/48 | 33.3 / 44.9 / 106.3 | 411x515 |
| day astral_projection | 24.7 | 79/79 | 15.2 / 17.4 / 24.1 | 411x515 |
| day sunsalutation | 16.4 | 51/51 | 37.9 / 42.3 / 114.2 | 411x551 |
| day taichi | 17.5 | 55/55 | 34.0 / 43.9 / 106.2 | 411x515 |
| day workout | 15.7 | 49/49 | 37.9 / 42.4 / 115.3 | 411x515 |
| day workout-short | 14.9 | 46/46 | 37.4 / 42.0 / 44.5 | 411x515 |
| day workout-custom | 14.5 | 45/45 | 37.3 / 42.7 / 111.1 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 52.0 / 69.4 / 104.0 | 1026/1029 (99.7%) | 53.9 / 68.9 / 104.5 | 1028 | — |
| both swipe | 34.6 / 207.8 / 311.7 | 83/163 (50.9%) | 21.5 / 149.3 / 197.2 | 268 | 47.2 / 271.8 / 271.8 |
| both tab | 52.0 / 173.2 / 173.3 | 33/35 (94.3%) | 23.1 / 83.0 / 122.0 | 27 | — |
| both rest | — | — | — | 0 | — |
| day idle | 52.0 / 69.4 / 104.0 | 480/480 (100.0%) | 59.1 / 68.9 / 104.5 | 480 | — |
| day swipe | 51.9 / 190.6 / 242.4 | 44/79 (55.7%) | 39.0 / 151.9 / 197.2 | 127 | 53.9 / 212.2 / 212.2 |
| day tab | 69.3 / 138.6 / 138.6 | 19/19 (100.0%) | 34.1 / 122.0 / 122.0 | 15 | — |
| day rest | — | — | — | 0 | — |
| night idle | 52.0 / 69.4 / 103.9 | 546/549 (99.5%) | 48.6 / 68.3 / 92.2 | 548 | — |
| night swipe | 17.4 / 225.0 / 311.7 | 39/84 (46.4%) | 17.7 / 140.4 / 185.6 | 141 | 33.7 / 271.8 / 271.8 |
| night tab | 51.9 / 173.3 / 173.3 | 14/16 (87.5%) | 14.0 / 46.6 / 46.6 | 12 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.3 / 86.7 / 86.7 | 5/5 (100.0%) | 32.0 / 69.4 / 69.4 | 7 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 78 | 34.7 / 52.1 / 52.1 | 596.2 | 51.9 / 277.1 / 277.1 | 277.1 | 33.738 |
| night meditation | 55 | 52.0 / 69.4 / 69.4 | 616.1 | 17.4 / 190.5 / 190.5 | 190.5 | 47.245 |
| night patterns | 81 | 34.6 / 52.1 / 103.8 | 539.2 | 52.0 / 207.9 / 207.9 | 207.9 | 26.814 |
| night astral_projection | 80 | 34.7 / 52.0 / 52.1 | 265.8 | 17.3 / 190.5 / 190.5 | 190.5 | 17.869 |
| night sunsalutation | 58 | 52.0 / 69.4 / 69.4 | 647.8 | 69.3 / 121.2 / 121.2 | 271.8 | 271.793 |
| night taichi | 62 | 52.0 / 69.3 / 103.9 | 514.4 | 69.2 / 225.0 / 225.0 | 225.0 | 20.555 |
| night workout | 51 | 69.2 / 69.4 / 86.6 | 555.9 | 17.4 / 294.5 / 294.5 | 294.5 | 22.845 |
| night workout-short | 46 | 69.3 / 86.6 / 103.8 | 562.2 | 69.2 / 311.7 / 311.7 | 311.7 | 63.211 |
| night workout-custom | 47 | 69.3 / 86.6 / 86.7 | 565.2 | 17.3 / 259.9 / 259.9 | 259.9 | 197.493 |
| day whm | 60 | 52.0 / 69.3 / 69.3 | 555.2 | 17.3 / 190.6 / 190.6 | 190.6 | 19.761 |
| day meditation | 49 | 69.2 / 69.5 / 86.7 | 584.3 | 86.6 / 155.9 / 155.9 | 155.9 | 66.079 |
| day patterns | 49 | 69.3 / 103.9 / 104.0 | 468.2 | 69.3 / 207.8 / 207.8 | 207.8 | 25.275 |
| day astral_projection | 80 | 34.7 / 52.1 / 52.1 | 241.1 | 17.3 / 190.5 / 190.5 | 190.5 | 53.857 |
| day sunsalutation | 52 | 52.0 / 69.5 / 103.9 | 634.9 | 86.6 / 190.5 / 190.5 | 190.5 | 48.194 |
| day taichi | 56 | 52.0 / 86.6 / 103.8 | 479.7 | 86.6 / 138.6 / 138.6 | 138.6 | 45.761 |
| day workout | 50 | 69.3 / 69.4 / 86.6 | 633.4 | 69.3 / 155.9 / 155.9 | 300.4 | 71.768 |
| day workout-short | 47 | 69.3 / 69.4 / 86.7 | 493.8 | 86.5 / 242.4 / 242.4 | 242.4 | 74.428 |
| day workout-custom | 46 | 69.3 / 69.4 / 103.9 | 565.4 | 17.3 / 34.6 / 34.6 | 319.2 | 212.187 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 303.3 | 314.5 | 461.2–463.2 | 516.6–518.6 |
| night/tab/sunsalutation | 156.7 | 160.2 | 235.9–237.9 | 263.4–265.4 |
| night/tab/taichi | 161.4 | 161.7 | 220.0–222.0 | 251.1–253.1 |
| night/tab/workout | 155.4 | 158.1 | 236.0–238.0 | 293.5–295.6 |
| toggle-1 | 340.1 | 344.1 | 616.1–618.1 | 657.4–659.4 |
| day/tab/whm | 90.4 | 91.1 | 248.1–250.1 | 298.6–300.7 |
| day/tab/sunsalutation | 77.3 | 89.3 | 192.9–194.9 | 224.8–226.8 |
| day/tab/taichi | 130.6 | 241.5 | 379.0–381.0 | 394.2–396.2 |
| day/tab/workout | 60.8 | 71.5 | 164.3–166.3 | 205.1–207.1 |

PSS started at 573.6 MiB, reached 647.8 MiB in samples and ended at 593.4 MiB.
