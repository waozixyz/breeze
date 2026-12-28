# Native Practice banners on Moto e6 play

## Results through build 274

Each full run includes nine cards in both themes. Fourteen swipes move to
another card. Four check that a single-card tab stays in place. The phone
reported 17.13 ms per refresh. Only 15 of 249 measured intervals during
motion exceeded 1.5 refresh periods in build 274, down from 33 of 73 in
build 269. The counts exclude time before the first presentation and after
the scheduled end of motion. A swap measures submission to the display.

| Moto measurement | 269 | 273 | 274 |
|---|---:|---:|---:|
| Touch to first sliding swap, median ms | 189.5 | 89.3 | 55.1 |
| Frame gap during motion, p95 ms | 173.1 | 69.3 | 34.6 |
| Longest pause after landing, median ms | 207.8 | 211.1 | 138.6 |
| Longest pause after landing, worst ms | 314.0 | 242.6 | 322.2 |
| Median of 18 hands-off frame rates, fps | 17.5 | 17.8 | 36.1 |
| Highest sampled hands-off PSS, MiB | 700.4 | 648.7 | 302.9 |

The [renderer](https://git.waozi.xyz/ziran/ziran/commit/dd72b0b174529e09ae4c16b9c0cb55778d716efe)
prepares neighboring cards. Each [guide](https://git.waozi.xyz/waozi/practice/commit/9a56bc3637e5fa13ecdeec217e094550d8c837d5)
keeps its skeleton between frames. The first night swipe from Wim Hof
still took 306.8 ms to rebuild the tree after release. Astral Projection
ran at 23.7–23.8 fps. No card sustained one presentation per refresh.

## Reproducing the measurements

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

### Transition measurements from build 269 onward

The driver logs native down and up, the renderer's offset and capture ID at
swap, the scheduled settle time and the serial of each populated Three draw.
`scroll_ns` contains start, completion, sliding, fading, swap start, offset,
minimum, maximum and capture ID. `scene_serials` pairs time and frame ID.
The phase table uses only swipes with a recorded native settle. These are
the seven movable cards in each theme on a full run. Each gap uses two
display timestamps within the same swipe, from down through the scheduled
end of motion. The first sliding swap can precede display. The longest
silence after settle includes both boundaries, even with no presentation.
The renderer may use an existing texture without another Three draw.

Use `--transitions` with a new output directory for the shorter loop. It
checks all seven destinations in both directions plus a subthreshold drag
on each carousel. It starts immediately after a mode switch and skips the
idle windows. Keep these runs separate from full-run comparisons.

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

## Build 269

[Raw Moto timing data](moto-banners-269.json)

This run uses native finger tracking and the shared pose sampler. All 18 selections matched. Both rest windows were quiet.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 24.1 | 74/75 | 33.9 / 38.8 / 43.1 | 411x515 |
| night meditation | 17.0 | 52/52 | 38.0 / 41.7 / 45.7 | 411x515 |
| night patterns | 25.1 | 77/79 | 30.9 / 33.4 / 104.9 | 411x515 |
| night astral_projection | 23.5 | 74/74 | 15.0 / 16.8 / 25.4 | 411x515 |
| night sunsalutation | 18.1 | 56/56 | 36.9 / 41.0 / 101.8 | 411x551 |
| night taichi | 11.2 | 35/35 | 32.8 / 50.8 / 210.4 | 411x515 |
| night workout | 17.4 | 53/53 | 37.3 / 42.5 / 43.7 | 411x515 |
| night workout-short | 15.7 | 49/49 | 37.4 / 39.9 / 45.6 | 411x515 |
| night workout-custom | 16.0 | 50/50 | 37.1 / 38.9 / 43.7 | 411x515 |
| day whm | 18.9 | 58/58 | 33.1 / 35.0 / 96.7 | 411x515 |
| day meditation | 16.4 | 51/51 | 37.3 / 41.4 / 111.4 | 411x515 |
| day patterns | 19.0 | 58/58 | 30.1 / 32.7 / 103.4 | 411x515 |
| day astral_projection | 23.2 | 74/74 | 15.3 / 17.5 / 75.4 | 411x515 |
| day sunsalutation | 17.5 | 54/54 | 37.1 / 39.1 / 43.0 | 411x551 |
| day taichi | 19.2 | 60/60 | 32.4 / 34.8 / 102.4 | 411x515 |
| day workout | 15.6 | 49/49 | 37.4 / 39.5 / 44.2 | 411x515 |
| day workout-short | 13.8 | 42/42 | 37.1 / 42.3 / 117.4 | 411x515 |
| day workout-custom | 14.3 | 44/44 | 37.2 / 40.3 / 43.6 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 52.0 / 69.4 / 1402.8 | 1010/1013 (99.7%) | 52.6 / 69.4 / 77.0 | 1013 | — |
| both swipe | 34.6 / 207.8 / 311.8 | 86/169 (50.9%) | 21.5 / 137.0 / 189.5 | 280 | 36.7 / 195.1 / 195.1 |
| both tab | 52.0 / 138.6 / 207.9 | 36/41 (87.8%) | 37.3 / 73.6 / 170.7 | 30 | — |
| both rest | — | — | — | 0 | — |
| day idle | 52.0 / 69.4 / 103.9 | 490/490 (100.0%) | 54.2 / 73.4 / 77.0 | 490 | — |
| day swipe | 17.4 / 207.8 / 294.5 | 41/83 (49.4%) | 10.0 / 129.9 / 189.5 | 135 | 48.9 / 176.0 / 176.0 |
| day tab | 52.0 / 121.3 / 207.9 | 22/25 (88.0%) | 44.2 / 83.0 / 170.7 | 19 | — |
| day rest | — | — | — | 0 | — |
| night idle | 52.0 / 69.4 / 1402.8 | 520/523 (99.4%) | 51.1 / 64.0 / 73.2 | 523 | — |
| night swipe | 34.6 / 242.6 / 311.8 | 45/86 (52.3%) | 26.2 / 137.0 / 181.3 | 145 | 33.1 / 195.1 / 195.1 |
| night tab | 51.9 / 173.2 / 173.2 | 14/16 (87.5%) | 23.7 / 67.1 / 67.1 | 11 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.3 / 398.3 / 398.3 | 5/5 (100.0%) | 52.4 / 72.0 / 72.0 | 6 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 76 | 34.7 / 52.1 / 69.4 | 563.6 | 52.0 / 294.4 / 294.4 | 294.4 | 22.113 |
| night meditation | 53 | 52.0 / 69.4 / 86.7 | 700.4 | 34.6 / 121.2 / 121.2 | 166.1 | 166.095 |
| night patterns | 80 | 34.6 / 52.1 / 86.4 | 525.3 | 34.6 / 207.8 / 207.8 | 207.8 | 52.451 |
| night astral_projection | 75 | 34.7 / 52.0 / 52.0 | 268.7 | 17.3 / 173.3 / 173.3 | 173.3 | 28.454 |
| night sunsalutation | 57 | 52.0 / 69.4 / 86.7 | 627.7 | 86.6 / 190.5 / 190.5 | 190.5 | 23.78 |
| night taichi | 36 | 52.0 / 52.1 / 1402.8 | 316.7 | 34.7 / 277.2 / 277.2 | 277.2 | 33.105 |
| night workout | 54 | 52.0 / 69.5 / 86.6 | 520.1 | 17.3 / 311.8 / 311.8 | 311.8 | 36.703 |
| night workout-short | 50 | 69.3 / 69.4 / 70.0 | 518.8 | 17.5 / 277.2 / 277.2 | 277.2 | 20.991 |
| night workout-custom | 51 | 69.3 / 69.4 / 69.6 | 522.0 | 17.3 / 242.6 / 242.6 | 242.6 | 195.061 |
| day whm | 59 | 52.0 / 69.4 / 86.7 | 498.1 | 17.4 / 207.8 / 207.8 | 207.8 | 39.315 |
| day meditation | 52 | 69.2 / 69.4 / 69.5 | 643.3 | 86.7 / 173.1 / 173.1 | 173.1 | 21.878 |
| day patterns | 59 | 52.0 / 69.3 / 69.4 | 602.4 | 17.3 / 207.8 / 207.8 | 207.8 | 12.705 |
| day astral_projection | 75 | 34.7 / 52.1 / 86.6 | 232.9 | 17.3 / 207.8 / 207.8 | 207.8 | 48.893 |
| day sunsalutation | 55 | 52.0 / 69.4 / 69.4 | 500.9 | 86.6 / 190.4 / 190.4 | 190.4 | 29.059 |
| day taichi | 61 | 52.0 / 52.1 / 86.6 | 580.8 | 52.0 / 207.9 / 207.9 | 207.9 | 55.081 |
| day workout | 50 | 69.3 / 69.4 / 86.7 | 508.9 | 69.5 / 294.5 / 294.5 | 294.5 | 93.054 |
| day workout-short | 43 | 69.3 / 86.7 / 103.9 | 586.7 | 86.6 / 277.1 / 277.1 | 277.1 | 104.569 |
| day workout-custom | 45 | 69.3 / 86.7 / 103.9 | 641.1 | 17.3 / 34.6 / 34.6 | 314.0 | 175.957 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 313.7 | 324.2 | 457.3–459.3 | 491.2–493.2 |
| night/tab/sunsalutation | 161.7 | 164.0 | 258.3–260.3 | 284.7–286.7 |
| night/tab/taichi | 160.3 | 161.8 | 259.0–261.0 | 292.6–294.6 |
| night/tab/workout | 155.5 | 158.5 | 247.9–249.9 | 289.5–291.5 |
| toggle-1 | 342.3 | 345.4 | 594.5–596.5 | 641.2–643.2 |
| day/tab/whm | 92.0 | 92.4 | 225.0–227.0 | 285.9–287.9 |
| day/tab/sunsalutation | 72.0 | 72.2 | 167.5–169.5 | 185.1–187.1 |
| day/tab/taichi | 81.6 | 82.4 | 227.1–229.1 | 251.3–253.3 |
| day/tab/workout | 60.3 | 61.0 | 126.4–128.4 | 130.9–132.9 |

14 native settles, 114 sliding swaps in the capture windows and 187 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.9 / 239.6 / 239.6 |
| Down to first sliding swap | 14 | 189.5 / 231.9 / 231.9 |
| Presentation gaps through settle | 73 | 17.4 / 173.1 / 207.8 |
| Sliding render to swap | 114 | 9.6 / 170.2 / 189.5 |
| Tree rebuild after release | 14 | 157.3 / 238.1 / 238.1 |
| Longest silence after settle | 14 | 207.8 / 314.0 / 314.0 |

PSS started at 505.9 MiB, reached 700.4 MiB in samples and ended at 530.9 MiB.

## Build 270

[Raw Moto timing data](moto-banners-270.json)

The compositor keeps up to two extra resolved textures for small canvases. All 18 selections matched. During the 14 native transitions, sliding swaps rose from 114 to 201 and Three draws through settle fell from 187 to 30. The longer post-settle silence still needed work.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 21.7 | 67/67 | 33.2 / 35.6 / 91.2 | 411x515 |
| night meditation | 16.1 | 50/50 | 37.9 / 44.6 / 115.4 | 411x515 |
| night patterns | 27.9 | 84/87 | 31.0 / 34.2 / 103.5 | 411x515 |
| night astral_projection | 23.7 | 75/75 | 11.6 / 16.2 / 24.2 | 411x515 |
| night sunsalutation | 17.3 | 54/54 | 37.4 / 41.3 / 45.8 | 411x551 |
| night taichi | 27.4 | 85/86 | 33.1 / 34.9 / 41.0 | 411x515 |
| night workout | 16.8 | 52/52 | 37.7 / 41.2 / 45.1 | 411x515 |
| night workout-short | 15.6 | 48/48 | 37.2 / 39.8 / 45.6 | 411x515 |
| night workout-custom | 15.2 | 46/46 | 37.4 / 40.0 / 45.4 | 411x515 |
| day whm | 18.5 | 57/57 | 33.3 / 35.8 / 91.8 | 411x515 |
| day meditation | 16.7 | 52/52 | 37.3 / 42.0 / 111.6 | 411x515 |
| day patterns | 18.4 | 57/57 | 30.0 / 34.9 / 125.3 | 411x515 |
| day astral_projection | 23.6 | 76/76 | 14.9 / 17.0 / 80.2 | 411x515 |
| day sunsalutation | 17.8 | 56/56 | 36.7 / 41.9 / 107.8 | 411x551 |
| day taichi | 15.2 | 47/47 | 34.8 / 41.1 / 110.5 | 411x515 |
| day workout | 16.3 | 51/51 | 37.3 / 42.2 / 114.0 | 411x515 |
| day workout-short | 13.7 | 42/42 | 37.3 / 40.6 / 119.0 | 411x515 |
| day workout-custom | 14.5 | 45/45 | 37.0 / 39.1 / 42.7 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 52.0 / 69.4 / 103.9 | 1044/1048 (99.6%) | 53.8 / 70.5 / 97.5 | 1050 | — |
| both swipe | 17.3 / 173.2 / 329.1 | 63/251 (25.1%) | 8.4 / 78.1 / 161.4 | 67 | 28.9 / 159.6 / 159.6 |
| both tab | 52.0 / 138.5 / 190.6 | 38/44 (86.4%) | 32.0 / 76.7 / 95.4 | 29 | — |
| both rest | — | — | — | 0 | — |
| day idle | 52.0 / 86.5 / 103.9 | 483/483 (100.0%) | 56.7 / 72.8 / 84.0 | 482 | — |
| day swipe | 17.3 / 173.3 / 294.4 | 30/128 (23.4%) | 8.8 / 78.1 / 153.3 | 33 | 38.2 / 159.6 / 159.6 |
| day tab | 52.0 / 138.4 / 173.1 | 24/28 (85.7%) | 44.0 / 78.5 / 95.4 | 19 | — |
| day rest | — | — | — | 0 | — |
| night idle | 51.9 / 69.4 / 103.9 | 561/565 (99.3%) | 44.3 / 65.4 / 97.5 | 568 | — |
| night swipe | 17.3 / 155.9 / 329.1 | 33/123 (26.8%) | 7.8 / 60.8 / 161.4 | 34 | 28.9 / 158.1 / 158.1 |
| night tab | 52.0 / 190.6 / 190.6 | 14/16 (87.5%) | 26.4 / 62.0 / 62.0 | 10 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.3 / 86.5 / 86.5 | 5/5 (100.0%) | 62.9 / 77.0 / 77.0 | 7 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 68 | 51.9 / 52.0 / 52.1 | 525.4 | 17.3 / 69.3 / 69.3 | 308.3 | 61.828 |
| night meditation | 51 | 69.2 / 69.4 / 103.9 | 580.2 | 17.3 / 190.4 / 190.4 | 190.4 | 14.225 |
| night patterns | 88 | 34.6 / 52.0 / 103.9 | 553.1 | 17.3 / 155.9 / 155.9 | 155.9 | 6.15 |
| night astral_projection | 76 | 34.7 / 52.1 / 52.1 | 267.6 | 17.3 / 51.9 / 190.6 | 190.6 | 30.641 |
| night sunsalutation | 55 | 52.0 / 69.4 / 86.6 | 502.5 | 51.9 / 329.1 / 329.1 | 329.1 | 42.992 |
| night taichi | 87 | 34.6 / 52.0 / 52.1 | 477.4 | 52.0 / 259.8 / 259.8 | 259.8 | 11.521 |
| night workout | 53 | 52.0 / 69.4 / 86.6 | 536.5 | 17.3 / 86.6 / 86.6 | 320.3 | 17.496 |
| night workout-short | 49 | 69.3 / 69.4 / 86.7 | 594.4 | 17.3 / 155.9 / 155.9 | 310.8 | 28.894 |
| night workout-custom | 47 | 69.3 / 86.5 / 86.7 | 552.4 | 17.3 / 17.5 / 17.5 | 315.2 | 158.13 |
| day whm | 58 | 52.0 / 69.4 / 69.4 | 480.5 | 17.3 / 69.3 / 207.8 | 207.8 | 48.958 |
| day meditation | 53 | 52.0 / 69.4 / 86.6 | 635.0 | 17.3 / 173.3 / 173.3 | 173.3 | 8.692 |
| day patterns | 58 | 52.0 / 69.4 / 86.7 | 628.2 | 17.3 / 242.4 / 242.4 | 242.4 | 21.075 |
| day astral_projection | 77 | 34.7 / 52.0 / 69.3 | 242.6 | 17.3 / 52.0 / 225.1 | 225.1 | 38.151 |
| day sunsalutation | 57 | 52.0 / 69.4 / 103.9 | 526.2 | 86.5 / 207.8 / 207.8 | 207.8 | 17.015 |
| day taichi | 48 | 69.3 / 86.6 / 103.8 | 575.5 | 69.3 / 242.5 / 242.5 | 242.5 | 52.931 |
| day workout | 52 | 69.2 / 69.4 / 86.6 | 530.8 | 17.3 / 86.6 / 86.6 | 317.8 | 18.006 |
| day workout-short | 43 | 69.3 / 86.7 / 86.7 | 607.7 | 17.4 / 294.4 / 294.4 | 294.4 | 75.198 |
| day workout-custom | 46 | 69.3 / 86.6 / 86.8 | 619.4 | 17.3 / 17.4 / 17.4 | 324.4 | 159.593 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 304.2 | 319.2 | 550.2–552.3 | 583.4–585.4 |
| night/tab/sunsalutation | 158.6 | 172.4 | 290.1–292.1 | 304.0–306.0 |
| night/tab/taichi | 247.3 | 262.5 | 393.2–395.2 | 411.0–413.0 |
| night/tab/workout | 159.5 | 164.3 | 229.7–231.7 | 253.8–255.8 |
| toggle-1 | 350.8 | 360.3 | 627.2–629.2 | 678.3–680.3 |
| day/tab/whm | 98.3 | 101.0 | 273.6–275.6 | 334.0–336.0 |
| day/tab/sunsalutation | 77.3 | 80.1 | 170.1–172.2 | 191.8–193.8 |
| day/tab/taichi | 84.8 | 86.3 | 208.4–210.4 | 220.9–222.9 |
| day/tab/workout | 70.5 | 104.2 | 201.4–203.4 | 222.4–224.4 |

14 native settles, 201 sliding swaps in the capture windows and 30 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 236.8 / 239.4 / 239.4 |
| Down to first sliding swap | 14 | 129.4 / 271.3 / 271.3 |
| Presentation gaps through settle | 156 | 17.3 / 86.6 / 155.9 |
| Sliding render to swap | 201 | 8.0 / 55.8 / 161.4 |
| Tree rebuild after release | 14 | 198.6 / 275.1 / 275.1 |
| Longest silence after settle | 14 | 242.4 / 324.4 / 324.4 |

PSS started at 546.7 MiB, reached 635.0 MiB in samples and ended at 555.7 MiB.

## Build 271, short transition loop

[Raw Moto timing data](moto-transitions-271.json)

All seven cards moved forward and backward. Both short drags kept the
original card. The loop included a theme switch and the Workout tab.
Fifteen of the sixteen gestures logged a native settle. Their median tree
rebuild took 45.6 ms. One gesture took 1,388.0 ms from down to up and
included a 1,056.5 ms presentation gap. The capture retains this outlier.

15 native settles, 179 sliding swaps in the capture windows and 46 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 15 | 237.9 / 1388.0 / 1388.0 |
| Down to first sliding swap | 15 | 126.9 / 247.3 / 247.3 |
| Presentation gaps through settle | 138 | 17.3 / 121.2 / 1056.5 |
| Sliding render to swap | 179 | 8.4 / 73.6 / 191.3 |
| Tree rebuild after release | 15 | 45.6 / 304.6 / 304.6 |
| Longest silence after settle | 15 | 173.2 / 323.5 / 323.5 |

## Build 272

[Raw Moto timing data](moto-banners-272.json)

This experiment used hardware multisampling instead of the regular 2×2 grid. Astral Projection improved, but Tai Chi and Workout slowed down at night. The change was dropped. The run also includes retained model uniforms, provider-aware memoization and immediate animation on single-card tabs.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 21.7 | 67/67 | 33.4 / 36.1 / 98.9 | 411x515 |
| night meditation | 15.5 | 48/48 | 38.6 / 44.0 / 111.2 | 411x515 |
| night patterns | 27.9 | 84/87 | 30.3 / 33.6 / 98.1 | 411x515 |
| night astral_projection | 32.2 | 81/102 | 7.4 / 9.7 / 19.1 | 411x515 |
| night sunsalutation | 17.6 | 54/54 | 37.3 / 41.9 / 103.2 | 411x551 |
| night taichi | 19.8 | 62/62 | 32.3 / 34.5 / 102.8 | 411x515 |
| night workout | 14.7 | 46/46 | 37.6 / 46.0 / 120.2 | 411x515 |
| night workout-short | 14.6 | 45/45 | 36.9 / 42.5 / 113.5 | 411x515 |
| night workout-custom | 14.6 | 45/45 | 36.8 / 42.6 / 114.8 | 411x515 |
| day whm | 19.0 | 59/59 | 33.0 / 35.0 / 93.5 | 411x515 |
| day meditation | 15.9 | 49/49 | 37.3 / 42.9 / 112.0 | 411x515 |
| day patterns | 18.3 | 57/57 | 29.9 / 32.7 / 101.7 | 411x515 |
| day astral_projection | 32.0 | 82/102 | 8.0 / 10.1 / 56.0 | 411x515 |
| day sunsalutation | 17.7 | 55/55 | 36.8 / 41.3 / 42.9 | 411x551 |
| day taichi | 17.6 | 55/55 | 32.8 / 36.7 / 111.9 | 411x515 |
| day workout | 15.9 | 49/49 | 37.6 / 40.8 / 43.3 | 411x515 |
| day workout-short | 14.5 | 45/45 | 37.2 / 40.5 / 119.0 | 411x515 |
| day workout-custom | 14.3 | 44/44 | 37.0 / 41.6 / 115.0 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 52.0 / 69.4 / 121.3 | 1027/1071 (95.9%) | 52.4 / 72.2 / 100.8 | 1072 | — |
| both swipe | 17.3 / 155.8 / 259.7 | 100/273 (36.6%) | 10.3 / 85.8 / 169.7 | 97 | 45.8 / 200.4 / 200.4 |
| both tab | 52.0 / 121.3 / 173.2 | 35/41 (85.4%) | 28.2 / 77.4 / 181.8 | 26 | — |
| both rest | — | — | — | 0 | — |
| day idle | 52.0 / 69.4 / 103.8 | 495/515 (96.1%) | 55.4 / 69.9 / 80.6 | 516 | — |
| day swipe | 17.3 / 121.2 / 190.6 | 53/149 (35.6%) | 10.2 / 85.8 / 164.0 | 47 | 54.9 / 147.6 / 147.6 |
| day tab | 52.0 / 104.0 / 121.3 | 19/25 (76.0%) | 34.3 / 77.4 / 181.8 | 19 | — |
| day rest | — | — | — | 0 | — |
| night idle | 51.9 / 69.4 / 121.3 | 532/556 (95.7%) | 49.2 / 72.2 / 100.8 | 556 | — |
| night swipe | 17.3 / 155.9 / 259.7 | 47/124 (37.9%) | 10.9 / 85.5 / 169.7 | 50 | 45.8 / 200.4 / 200.4 |
| night tab | 52.0 / 173.2 / 173.2 | 16/16 (100.0%) | 5.6 / 56.1 / 56.1 | 7 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.3 / 294.4 / 294.4 | 5/5 (100.0%) | 48.2 / 80.0 / 80.0 | 9 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 68 | 52.0 / 52.1 / 86.7 | 509.2 | 51.9 / 259.7 / 259.7 | 259.7 | 26.282 |
| night meditation | 49 | 69.2 / 86.6 / 103.9 | 587.9 | 17.3 / 173.2 / 173.2 | 173.2 | 28.879 |
| night patterns | 88 | 34.6 / 52.0 / 86.7 | 579.9 | 17.3 / 190.5 / 190.5 | 191.1 | 45.788 |
| night astral_projection | 103 | 34.6 / 34.7 / 34.9 | 243.7 | 17.3 / 86.6 / 207.8 | 207.8 | 39.42 |
| night sunsalutation | 55 | 52.0 / 69.4 / 69.4 | 623.8 | 34.6 / 69.3 / 69.3 | 200.4 | 200.37 |
| night taichi | 63 | 51.9 / 69.3 / 69.4 | 509.4 | 52.0 / 69.3 / 69.3 | 69.3 | 54.515 |
| night workout | 47 | 69.3 / 86.7 / 121.3 | 552.4 | 17.3 / 155.9 / 155.9 | 155.9 | 15.151 |
| night workout-short | 46 | 69.3 / 86.7 / 104.0 | 556.0 | 17.4 / 155.9 / 155.9 | 155.9 | 69.042 |
| night workout-custom | 46 | 69.3 / 86.7 / 104.0 | 553.5 | 17.3 / 155.9 / 155.9 | 155.9 | 145.193 |
| day whm | 60 | 52.0 / 69.3 / 69.4 | 479.4 | 17.3 / 190.6 / 190.6 | 190.6 | 32.272 |
| day meditation | 50 | 69.2 / 69.4 / 69.4 | 620.1 | 17.3 / 155.8 / 155.8 | 155.8 | 32.703 |
| day patterns | 58 | 52.0 / 69.4 / 103.8 | 583.0 | 17.3 / 121.2 / 138.6 | 138.6 | 58.227 |
| day astral_projection | 103 | 34.6 / 34.8 / 34.8 | 229.9 | 17.3 / 34.7 / 103.8 | 206.2 | 10.793 |
| day sunsalutation | 56 | 52.0 / 69.4 / 69.4 | 562.9 | 69.2 / 86.6 / 86.6 | 86.6 | 20.317 |
| day taichi | 56 | 52.0 / 69.4 / 86.7 | 538.2 | 52.0 / 69.3 / 69.3 | 69.3 | 57.272 |
| day workout | 50 | 69.2 / 69.4 / 86.7 | 496.6 | 17.3 / 173.3 / 173.3 | 173.3 | 56.001 |
| day workout-short | 46 | 69.3 / 86.6 / 86.7 | 551.1 | 17.4 / 173.2 / 173.2 | 173.2 | 54.935 |
| day workout-custom | 45 | 69.3 / 86.6 / 86.7 | 616.2 | 17.3 / 155.9 / 155.9 | 155.9 | 147.597 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 221.8 | 231.6 | 380.2–382.2 | 409.8–411.8 |
| night/tab/sunsalutation | 162.7 | 170.1 | 276.9–278.9 | 288.4–290.4 |
| night/tab/taichi | 235.5 | 238.1 | 307.1–309.1 | 318.1–320.1 |
| night/tab/workout | 166.3 | 171.7 | 234.7–236.7 | 267.9–269.9 |
| toggle-1 | 237.7 | 247.0 | 523.0–525.0 | 565.7–567.7 |
| day/tab/whm | 95.8 | 96.7 | 191.4–193.5 | 207.2–209.2 |
| day/tab/sunsalutation | 77.8 | 77.9 | 169.0–171.0 | 196.6–198.6 |
| day/tab/taichi | 84.7 | 85.8 | 173.5–175.5 | 194.4–196.4 |
| day/tab/workout | 62.9 | 63.4 | 148.8–150.8 | 160.2–162.2 |

14 native settles, 185 sliding swaps in the capture windows and 36 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 238.0 / 240.7 / 240.7 |
| Down to first sliding swap | 14 | 143.2 / 273.3 / 273.3 |
| Presentation gaps through settle | 140 | 17.3 / 86.6 / 190.5 |
| Sliding render to swap | 185 | 8.5 / 82.1 / 169.7 |
| Tree rebuild after release | 14 | 48.3 / 225.0 / 225.0 |
| Longest silence after settle | 14 | 173.2 / 259.7 / 259.7 |

PSS started at 601.3 MiB, reached 623.8 MiB in samples and ended at 548.2 MiB.

## Build 273

[Raw Moto timing data](moto-banners-273.json)

The renderer prepares one stationary neighboring canvas at a time, within its existing three slots. Moving frames skip offscreen canvases. This run uses the regular 2×2 grid again. All 18 selections matched and both rest windows had no presentations.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 19.7 | 57/61 | 35.9 / 43.1 / 53.5 | 411x515 |
| night meditation | 21.3 | 67/67 | 39.4 / 45.4 / 119.9 | 411x515 |
| night patterns | 25.2 | 77/79 | 30.4 / 34.5 / 41.0 | 411x515 |
| night astral_projection | 25.2 | 80/80 | 7.6 / 10.0 / 75.1 | 411x515 |
| night sunsalutation | 17.5 | 55/55 | 37.2 / 43.7 / 110.0 | 411x551 |
| night taichi | 18.7 | 58/58 | 33.1 / 37.1 / 41.2 | 411x515 |
| night workout | 16.8 | 52/52 | 37.7 / 39.8 / 45.6 | 411x515 |
| night workout-short | 15.2 | 47/47 | 37.2 / 38.9 / 45.4 | 411x515 |
| night workout-custom | 13.8 | 44/44 | 38.4 / 45.0 / 94.8 | 411x515 |
| day whm | 18.1 | 56/56 | 33.3 / 37.5 / 101.1 | 411x515 |
| day meditation | 13.7 | 42/42 | 39.2 / 44.0 / 113.0 | 411x515 |
| day patterns | 19.1 | 59/59 | 30.1 / 34.0 / 37.1 | 411x515 |
| day astral_projection | 25.1 | 80/80 | 7.9 / 10.2 / 56.9 | 411x515 |
| day sunsalutation | 17.5 | 54/54 | 37.0 / 39.7 / 42.7 | 411x551 |
| day taichi | 18.6 | 58/58 | 32.3 / 37.2 / 105.3 | 411x515 |
| day workout | 15.7 | 49/49 | 37.3 / 41.0 / 43.7 | 411x515 |
| day workout-short | 15.0 | 47/47 | 37.1 / 41.9 / 45.7 | 411x515 |
| day workout-custom | 14.3 | 45/45 | 36.9 / 42.6 / 136.0 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 52.0 / 69.5 / 640.8 | 1027/1033 (99.4%) | 52.2 / 71.9 / 95.5 | 1034 | — |
| both swipe | 17.3 / 86.7 / 242.6 | 93/320 (29.1%) | 8.5 / 74.0 / 165.1 | 91 | 43.3 / 84.4 / 84.4 |
| both tab | 52.0 / 120.3 / 190.6 | 34/40 (85.0%) | 35.9 / 68.9 / 171.3 | 26 | — |
| both rest | — | — | — | 0 | — |
| day idle | 52.0 / 86.6 / 104.0 | 490/490 (100.0%) | 55.7 / 73.9 / 95.5 | 490 | — |
| day swipe | 17.3 / 103.9 / 242.6 | 46/150 (30.7%) | 7.9 / 77.0 / 165.1 | 47 | 46.7 / 84.4 / 84.4 |
| day tab | 52.0 / 120.3 / 138.6 | 18/23 (78.3%) | 36.2 / 73.2 / 171.3 | 16 | — |
| day rest | — | — | — | 0 | — |
| night idle | 52.0 / 69.4 / 640.8 | 537/543 (98.9%) | 47.9 / 70.4 / 87.8 | 544 | — |
| night swipe | 17.3 / 86.6 / 225.1 | 47/170 (27.6%) | 9.0 / 71.4 / 86.7 | 44 | 42.9 / 75.2 / 75.2 |
| night tab | 52.0 / 190.6 / 190.6 | 16/17 (94.1%) | 27.9 / 67.7 / 67.7 | 10 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 69.2 / 294.4 / 294.4 | 6/6 (100.0%) | 69.5 / 74.5 / 74.5 | 10 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 62 | 34.7 / 52.0 / 640.8 | 332.9 | 17.3 / 34.6 / 225.1 | 225.1 | 47.627 |
| night meditation | 68 | 51.9 / 69.3 / 103.9 | 422.9 | 17.3 / 52.0 / 69.3 | 231.5 | 54.148 |
| night patterns | 80 | 34.6 / 52.1 / 69.3 | 622.2 | 17.3 / 103.9 / 103.9 | 217.4 | 35.284 |
| night astral_projection | 81 | 34.6 / 52.0 / 52.1 | 216.1 | 17.3 / 52.0 / 103.8 | 223.8 | 8.947 |
| night sunsalutation | 56 | 52.0 / 69.4 / 69.5 | 476.8 | 69.3 / 86.6 / 86.6 | 86.6 | 71.127 |
| night taichi | 59 | 52.0 / 69.4 / 69.4 | 457.5 | 52.0 / 69.4 / 69.4 | 69.4 | 42.949 |
| night workout | 53 | 52.0 / 69.4 / 86.7 | 490.0 | 17.3 / 86.6 / 155.9 | 155.9 | 27.115 |
| night workout-short | 48 | 69.3 / 69.4 / 86.7 | 561.2 | 17.3 / 86.6 / 155.7 | 155.7 | 75.198 |
| night workout-custom | 45 | 69.3 / 86.6 / 86.6 | 629.8 | 17.3 / 138.3 / 138.5 | 138.5 | 39.915 |
| day whm | 57 | 52.0 / 69.4 / 69.4 | 497.0 | 17.3 / 103.9 / 103.9 | 228.3 | 57.296 |
| day meditation | 43 | 69.3 / 103.9 / 103.9 | 648.7 | 17.3 / 104.0 / 104.0 | 218.6 | 84.382 |
| day patterns | 60 | 52.0 / 69.3 / 69.3 | 610.9 | 17.3 / 103.9 / 103.9 | 211.1 | 59.146 |
| day astral_projection | 81 | 34.6 / 52.0 / 52.1 | 212.4 | 17.3 / 52.0 / 138.5 | 178.7 | 40.941 |
| day sunsalutation | 55 | 52.0 / 69.4 / 69.4 | 460.9 | 69.2 / 86.6 / 86.6 | 86.6 | 31.23 |
| day taichi | 59 | 52.0 / 69.4 / 86.7 | 518.4 | 52.0 / 69.4 / 69.4 | 69.4 | 43.323 |
| day workout | 50 | 69.2 / 69.4 / 104.0 | 579.4 | 17.3 / 138.5 / 138.5 | 138.5 | 46.697 |
| day workout-short | 48 | 69.3 / 69.4 / 86.6 | 495.0 | 17.3 / 242.6 / 242.6 | 242.6 | 84.125 |
| day workout-custom | 46 | 69.3 / 86.7 / 103.9 | 536.5 | 17.3 / 86.6 / 156.0 | 156.0 | 39.917 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 235.5 | 247.9 | 422.3–424.3 | 470.4–472.4 |
| night/tab/sunsalutation | 151.6 | 157.1 | 244.9–246.9 | 270.5–272.5 |
| night/tab/taichi | 159.6 | 161.5 | 230.7–232.7 | 258.1–260.1 |
| night/tab/workout | 155.3 | 159.1 | 231.3–233.3 | 253.3–255.3 |
| toggle-1 | 242.8 | 251.1 | 550.1–552.1 | 595.0–597.0 |
| day/tab/whm | 98.1 | 108.9 | 190.8–192.8 | 204.6–206.6 |
| day/tab/sunsalutation | 76.9 | 78.8 | 184.7–186.7 | 220.9–222.9 |
| day/tab/taichi | 87.4 | 90.3 | 191.2–193.3 | 213.5–215.5 |
| day/tab/workout | 62.5 | 64.8 | 167.4–169.4 | 169.6–171.6 |

14 native settles, 237 sliding swaps in the capture windows and 24 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.5 / 242.9 / 242.9 |
| Down to first sliding swap | 14 | 89.3 / 195.2 / 195.2 |
| Presentation gaps through settle | 196 | 17.3 / 69.3 / 173.2 |
| Sliding render to swap | 237 | 7.7 / 40.9 / 165.1 |
| Tree rebuild after release | 14 | 62.1 / 220.2 / 220.2 |
| Longest silence after settle | 14 | 211.1 / 242.6 / 242.6 |

PSS started at 585.2 MiB, reached 648.7 MiB in samples and ended at 608.6 MiB.

## Build 274

[Raw Moto timing data](moto-banners-274.json)

Each card keeps its guide while pose and blink callbacks follow the scene clock. The renderer and sampling grid match build 273. All 18 selections matched, and both rest windows were quiet. These are development builds using the local SDK and modules.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 45.8 | 38/145 | 10.9 / 13.3 / 19.4 | 411x515 |
| night meditation | 35.9 | 70/115 | 6.2 / 8.4 / 43.9 | 411x515 |
| night patterns | 34.0 | 77/110 | 5.3 / 7.2 / 14.3 | 411x515 |
| night astral_projection | 23.8 | 76/76 | 7.7 / 9.9 / 17.7 | 411x515 |
| night sunsalutation | 39.7 | 58/128 | 6.0 / 7.9 / 15.6 | 411x551 |
| night taichi | 34.7 | 75/113 | 6.7 / 9.0 / 17.3 | 411x515 |
| night workout | 36.6 | 68/118 | 6.0 / 8.1 / 15.0 | 411x515 |
| night workout-short | 37.6 | 65/121 | 6.0 / 7.6 / 14.0 | 411x515 |
| night workout-custom | 36.1 | 70/117 | 6.0 / 8.1 / 16.4 | 411x515 |
| day whm | 46.3 | 37/149 | 10.7 / 12.8 / 49.6 | 411x515 |
| day meditation | 36.0 | 70/116 | 6.1 / 8.3 / 49.5 | 411x515 |
| day patterns | 34.0 | 77/110 | 5.8 / 8.1 / 16.9 | 411x515 |
| day astral_projection | 23.7 | 76/76 | 7.8 / 10.6 / 53.6 | 411x515 |
| day sunsalutation | 39.5 | 59/128 | 6.0 / 8.3 / 13.6 | 411x551 |
| day taichi | 34.9 | 74/113 | 6.2 / 8.0 / 15.6 | 411x515 |
| day workout | 36.6 | 68/118 | 6.0 / 7.4 / 15.5 | 411x515 |
| day workout-short | 37.7 | 64/120 | 6.0 / 7.7 / 57.0 | 411x515 |
| day workout-custom | 36.0 | 70/116 | 5.9 / 7.5 / 15.2 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 34.6 / 34.7 / 52.1 | 1192/2089 (57.1%) | 24.8 / 38.3 / 41.1 | 2085 | — |
| both swipe | 17.3 / 34.9 / 207.8 | 122/491 (24.8%) | 8.4 / 27.9 / 73.1 | 195 | 26.1 / 45.6 / 45.6 |
| both tab | 17.3 / 121.3 / 173.2 | 34/90 (37.8%) | 5.7 / 45.9 / 63.8 | 41 | — |
| both rest | — | — | — | 0 | — |
| day idle | 34.6 / 34.7 / 52.1 | 595/1046 (56.9%) | 24.8 / 38.2 / 40.0 | 1044 | — |
| day swipe | 17.3 / 51.9 / 207.8 | 63/248 (25.4%) | 7.9 / 27.9 / 66.3 | 99 | 24.2 / 42.6 / 42.6 |
| day tab | 17.3 / 103.9 / 121.3 | 24/64 (37.5%) | 5.7 / 45.9 / 63.8 | 30 | — |
| day rest | — | — | — | 0 | — |
| night idle | 34.6 / 34.7 / 52.1 | 597/1043 (57.2%) | 24.8 / 38.3 / 41.1 | 1041 | — |
| night swipe | 17.3 / 34.8 / 207.8 | 59/243 (24.3%) | 9.4 / 27.8 / 73.1 | 96 | 27.1 / 45.6 / 45.6 |
| night tab | 17.3 / 138.6 / 173.2 | 10/26 (38.5%) | 4.9 / 28.7 / 46.8 | 11 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 34.6 / 329.0 / 329.0 | 8/13 (61.5%) | 20.0 / 75.4 / 75.4 | 17 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 146 | 17.3 / 34.7 / 34.8 | 293.5 | 17.3 / 17.4 / 17.4 | 322.2 | 31.469 |
| night meditation | 116 | 34.6 / 34.7 / 34.8 | 286.2 | 17.3 / 34.6 / 103.9 | 215.0 | 34.506 |
| night patterns | 111 | 34.6 / 34.7 / 34.7 | 283.4 | 17.3 / 103.8 / 138.6 | 138.6 | 26.125 |
| night astral_projection | 77 | 34.7 / 52.0 / 52.1 | 302.9 | 17.3 / 86.5 / 207.8 | 207.8 | 31.886 |
| night sunsalutation | 129 | 17.4 / 34.7 / 34.9 | 234.8 | 17.3 / 34.8 / 34.9 | 34.9 | 27.136 |
| night taichi | 114 | 34.6 / 34.7 / 34.8 | 236.1 | 34.6 / 34.7 / 34.7 | 34.7 | 25.041 |
| night workout | 119 | 34.6 / 34.7 / 34.8 | 262.9 | 17.3 / 51.9 / 69.3 | 69.3 | 9.276 |
| night workout-short | 122 | 34.6 / 34.7 / 34.8 | 253.6 | 17.3 / 51.9 / 52.0 | 52.0 | 11.907 |
| night workout-custom | 118 | 34.6 / 34.7 / 34.9 | 251.5 | 17.3 / 34.8 / 69.3 | 69.3 | 45.556 |
| day whm | 150 | 17.3 / 34.7 / 34.7 | 282.0 | 17.3 / 17.5 / 173.2 | 173.2 | 16.022 |
| day meditation | 117 | 34.6 / 34.7 / 34.8 | 268.1 | 17.3 / 86.6 / 207.8 | 207.8 | 24.154 |
| day patterns | 111 | 34.6 / 34.7 / 34.7 | 257.6 | 17.3 / 104.0 / 155.9 | 155.9 | 36.686 |
| day astral_projection | 77 | 34.7 / 52.1 / 52.1 | 272.6 | 17.3 / 52.0 / 190.4 | 190.4 | 35.427 |
| day sunsalutation | 129 | 17.3 / 34.7 / 34.8 | 223.6 | 17.3 / 34.7 / 34.7 | 34.7 | 20.383 |
| day taichi | 114 | 34.6 / 34.8 / 34.8 | 208.3 | 34.6 / 34.7 / 34.8 | 34.8 | 42.557 |
| day workout | 119 | 34.6 / 34.7 / 34.7 | 219.1 | 17.3 / 34.7 / 52.0 | 52.0 | 24.068 |
| day workout-short | 121 | 34.6 / 34.7 / 34.8 | 216.6 | 17.3 / 52.0 / 86.6 | 86.6 | 3.476 |
| day workout-custom | 117 | 34.6 / 34.7 / 34.8 | 216.5 | 17.3 / 51.9 / 69.4 | 69.4 | 32.556 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 249.8 | 258.3 | 358.1–360.1 | 396.4–398.4 |
| night/tab/sunsalutation | 158.9 | 160.2 | 246.4–248.5 | 264.3–266.3 |
| night/tab/taichi | 134.5 | 134.6 | 189.6–191.6 | 201.7–203.7 |
| night/tab/workout | 158.9 | 158.9 | 200.1–202.1 | 216.5–218.5 |
| toggle-1 | 230.9 | 233.0 | 349.9–351.9 | 407.7–409.7 |
| day/tab/whm | 65.2 | 65.4 | 116.1–118.2 | 130.2–132.2 |
| day/tab/sunsalutation | 73.0 | 74.2 | 142.8–144.8 | 166.9–168.9 |
| day/tab/taichi | 55.2 | 55.2 | 97.5–99.5 | 114.0–116.0 |
| day/tab/workout | 29.1 | 30.5 | 94.8–96.8 | 100.3–102.3 |

14 native settles, 282 sliding swaps in the capture windows and 15 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.4 / 238.8 / 238.8 |
| Down to first sliding swap | 14 | 55.1 / 67.5 / 67.5 |
| Presentation gaps through settle | 249 | 17.3 / 34.6 / 52.0 |
| Sliding render to swap | 282 | 6.0 / 23.7 / 41.6 |
| Tree rebuild after release | 14 | 40.1 / 306.8 / 306.8 |
| Longest silence after settle | 14 | 138.6 / 322.2 / 322.2 |

PSS started at 289.6 MiB, reached 302.9 MiB in samples and ended at 218.4 MiB.

## Build 274, short transition loop

[Raw Moto timing data](moto-transitions-274.json)

The APK and app image matched the full run. All seven forward swipes and
seven reverse swipes reached the expected card. The short drags on Wim Hof
and Workout preserved the starting card. This separate night-mode loop
includes a theme switch and the Workout tab change.

14 native settles, 281 sliding swaps in the capture windows and 18 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 236.7 / 239.3 / 239.3 |
| Down to first sliding swap | 14 | 51.1 / 75.1 / 75.1 |
| Presentation gaps through settle | 246 | 17.3 / 34.6 / 52.0 |
| Sliding render to swap | 281 | 8.1 / 25.9 / 46.9 |
| Tree rebuild after release | 14 | 34.0 / 226.2 / 226.2 |
| Longest silence after settle | 14 | 173.2 / 242.5 / 242.5 |

## Build 276

[Raw Moto timing data](moto-banners-276.json)

The Android canvas draws one sample per logical pixel directly into the compositor texture. The renderer packs three rows per joint. Practice reuses the carousel, and the ZX runner includes paired ARM argument loads and the initial NEON text conversion. This run measures their combined effect. The Moto reported a 17.129 ms display period. The fastest cards presented a new frame about every 17.32 ms. Astral Projection still dropped frames in both themes. A pause after a swipe can outlast the measured slide.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 57.4 | 1/182 | 7.2 / 9.2 / 38.2 | 411x515 |
| night meditation | 57.7 | 0/182 | 5.0 / 6.1 / 13.0 | 411x515 |
| night patterns | 57.7 | 0/186 | 5.2 / 6.8 / 14.8 | 411x515 |
| night astral_projection | 52.7 | 16/169 | 7.5 / 9.0 / 17.1 | 411x515 |
| night sunsalutation | 57.4 | 1/185 | 5.8 / 7.5 / 14.8 | 411x551 |
| night taichi | 57.7 | 0/185 | 5.2 / 7.0 / 13.0 | 411x515 |
| night workout | 57.7 | 0/182 | 4.8 / 5.8 / 11.3 | 411x515 |
| night workout-short | 57.1 | 1/182 | 5.3 / 6.8 / 46.2 | 411x515 |
| night workout-custom | 57.7 | 0/184 | 5.2 / 7.0 / 15.9 | 411x515 |
| day whm | 57.1 | 1/180 | 7.3 / 8.2 / 40.4 | 411x515 |
| day meditation | 57.7 | 0/185 | 6.0 / 7.1 / 15.3 | 411x515 |
| day patterns | 57.7 | 0/185 | 5.8 / 7.0 / 16.8 | 411x515 |
| day astral_projection | 52.7 | 16/168 | 7.7 / 9.3 / 15.9 | 411x515 |
| day sunsalutation | 57.4 | 1/184 | 5.7 / 7.1 / 47.8 | 411x551 |
| day taichi | 57.7 | 0/185 | 5.2 / 6.8 / 12.9 | 411x515 |
| day workout | 57.7 | 0/183 | 5.1 / 6.4 / 11.7 | 411x515 |
| day workout-short | 57.7 | 0/184 | 5.1 / 6.6 / 13.0 | 411x515 |
| day workout-custom | 57.1 | 1/185 | 5.7 / 7.7 / 51.3 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 17.3 / 17.4 / 52.0 | 38/3276 (1.2%) | 7.1 / 16.1 / 20.4 | 3276 | — |
| both swipe | 17.3 / 34.5 / 277.1 | 32/615 (5.2%) | 6.4 / 16.2 / 29.3 | 286 | 28.3 / 43.2 / 43.2 |
| both tab | 17.3 / 103.9 / 207.9 | 20/106 (18.9%) | 6.8 / 16.4 / 44.0 | 70 | — |
| both rest | — | — | — | 0 | — |
| day idle | 17.3 / 17.4 / 52.0 | 19/1639 (1.2%) | 8.6 / 15.7 / 20.4 | 1638 | — |
| day swipe | 17.3 / 34.6 / 190.6 | 17/306 (5.6%) | 6.1 / 16.2 / 29.3 | 147 | 28.4 / 40.2 / 40.2 |
| day tab | 17.3 / 103.9 / 103.9 | 14/76 (18.4%) | 6.3 / 26.1 / 44.0 | 49 | — |
| day rest | — | — | — | 0 | — |
| night idle | 17.3 / 17.4 / 52.0 | 19/1637 (1.2%) | 6.8 / 16.2 / 20.1 | 1638 | — |
| night swipe | 17.3 / 17.5 / 277.1 | 15/309 (4.9%) | 6.5 / 16.1 / 27.1 | 139 | 28.3 / 43.2 / 43.2 |
| night tab | 17.3 / 173.2 / 207.9 | 6/30 (20.0%) | 7.2 / 16.4 / 16.4 | 21 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 17.3 / 363.7 / 363.7 | 3/17 (17.6%) | 7.2 / 50.5 / 50.5 | 20 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 183 | 17.3 / 17.4 / 34.7 | 245.0 | 17.3 / 17.4 / 277.1 | 277.1 | 28.31 |
| night meditation | 183 | 17.3 / 17.4 / 17.5 | 231.3 | 17.3 / 103.9 / 173.1 | 173.1 | 29.321 |
| night patterns | 187 | 17.3 / 17.4 / 17.6 | 239.9 | 17.3 / 103.8 / 103.9 | 103.9 | 26.5 |
| night astral_projection | 170 | 17.3 / 34.6 / 34.8 | 244.3 | 17.3 / 86.5 / 155.9 | 155.9 | 10.195 |
| night sunsalutation | 186 | 17.3 / 17.4 / 34.6 | 197.9 | 17.3 / 17.4 / 34.6 | 34.6 | 33.477 |
| night taichi | 186 | 17.3 / 17.4 / 17.6 | 187.6 | 17.3 / 17.4 / 17.4 | 17.4 | 21.894 |
| night workout | 183 | 17.3 / 17.4 / 17.5 | 187.8 | 17.3 / 34.5 / 34.7 | 34.7 | 29.969 |
| night workout-short | 183 | 17.3 / 17.4 / 52.0 | 185.5 | 17.3 / 34.5 / 52.0 | 52.0 | 25.186 |
| night workout-custom | 185 | 17.3 / 17.4 / 17.6 | 195.9 | 17.3 / 17.4 / 34.6 | 43.2 | 43.246 |
| day whm | 181 | 17.3 / 17.4 / 52.0 | 216.9 | 17.3 / 121.4 / 138.6 | 138.6 | 13.221 |
| day meditation | 186 | 17.3 / 17.4 / 17.5 | 223.4 | 17.3 / 86.6 / 190.6 | 190.6 | 23.215 |
| day patterns | 186 | 17.3 / 17.4 / 17.5 | 222.2 | 17.3 / 103.8 / 104.0 | 104.0 | 34.758 |
| day astral_projection | 169 | 17.3 / 34.6 / 34.8 | 233.4 | 17.3 / 104.0 / 138.5 | 138.5 | 14.004 |
| day sunsalutation | 185 | 17.3 / 17.4 / 34.6 | 198.0 | 17.3 / 17.4 / 34.6 | 34.6 | 28.433 |
| day taichi | 186 | 17.3 / 17.4 / 17.5 | 200.2 | 17.3 / 17.4 / 17.4 | 17.4 | 35.187 |
| day workout | 184 | 17.3 / 17.4 / 17.5 | 209.5 | 17.3 / 34.7 / 52.0 | 52.0 | 35.041 |
| day workout-short | 185 | 17.3 / 17.4 / 17.5 | 206.4 | 17.3 / 34.8 / 86.5 | 86.5 | 25.043 |
| day workout-custom | 186 | 17.3 / 17.4 / 52.0 | 206.9 | 17.3 / 51.9 / 52.0 | 52.0 | 40.158 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 262.7 | 281.8 | 387.3–389.4 | 410.1–412.1 |
| night/tab/sunsalutation | 156.6 | 161.8 | 236.1–238.1 | 258.9–260.9 |
| night/tab/taichi | 138.5 | 138.5 | 180.9–182.9 | 202.3–204.3 |
| night/tab/workout | 158.8 | 161.9 | 199.4–201.4 | 211.5–213.5 |
| toggle-1 | 238.6 | 241.1 | 332.5–334.5 | 348.9–350.9 |
| day/tab/whm | 67.6 | 67.6 | 114.4–116.4 | 145.3–147.3 |
| day/tab/sunsalutation | 73.4 | 73.4 | 139.5–141.6 | 172.7–174.7 |
| day/tab/taichi | 54.7 | 54.7 | 91.4–93.4 | 108.2–110.2 |
| day/tab/workout | 27.0 | 27.0 | 63.3–65.4 | 81.6–83.7 |

14 native settles, 306 sliding swaps in the capture windows and 10 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.2 / 238.8 / 238.8 |
| Down to first sliding swap | 14 | 25.7 / 40.2 / 40.2 |
| Presentation gaps through settle | 267 | 17.3 / 17.4 / 34.6 |
| Sliding render to swap | 306 | 2.9 / 16.1 / 17.8 |
| Tree rebuild after release | 14 | 44.1 / 246.5 / 246.5 |
| Longest silence after settle | 14 | 103.9 / 277.1 / 277.1 |

PSS started at 255.3 MiB, reached 255.3 MiB in samples and ended at 211.1 MiB.

## Build 277

[Raw Moto timing data](moto-banners-277.json)

Only the Android Astral Projection scene changed its resolution, from 411×515 to 360×451 on the Moto. Controls and captions still use display resolution. Its day and night windows had two gaps over 1.5 refresh periods combined, down from 32 in build 276. The first swipe still incurred a long tree rebuild. This APK predates the native terrain change.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 57.4 | 1/181 | 7.1 / 8.8 / 31.2 | 411x515 |
| night meditation | 57.4 | 1/182 | 4.5 / 6.9 / 39.2 | 411x515 |
| night patterns | 57.7 | 0/185 | 5.0 / 6.9 / 15.4 | 411x515 |
| night astral_projection | 57.1 | 2/181 | 6.9 / 8.6 / 15.6 | 360x451 |
| night sunsalutation | 57.1 | 1/182 | 5.2 / 7.0 / 40.2 | 411x551 |
| night taichi | 57.1 | 1/180 | 3.7 / 4.6 / 39.6 | 411x515 |
| night workout | 57.7 | 0/183 | 4.8 / 6.5 / 13.1 | 411x515 |
| night workout-short | 57.7 | 0/182 | 4.6 / 6.0 / 12.3 | 411x515 |
| night workout-custom | 57.1 | 1/180 | 4.6 / 6.1 / 42.3 | 411x515 |
| day whm | 57.1 | 1/180 | 7.2 / 8.1 / 37.2 | 411x515 |
| day meditation | 57.4 | 1/182 | 5.7 / 7.3 / 14.6 | 411x515 |
| day patterns | 57.7 | 0/186 | 5.8 / 7.3 / 15.1 | 411x515 |
| day astral_projection | 57.7 | 0/183 | 6.9 / 9.1 / 16.9 | 360x451 |
| day sunsalutation | 57.7 | 0/184 | 5.4 / 7.0 / 14.3 | 411x551 |
| day taichi | 57.7 | 0/186 | 5.3 / 7.0 / 13.6 | 411x515 |
| day workout | 57.4 | 1/182 | 5.1 / 6.5 / 14.1 | 411x515 |
| day workout-short | 57.7 | 0/186 | 6.0 / 7.3 / 14.5 | 411x515 |
| day workout-custom | 57.7 | 0/182 | 3.8 / 5.5 / 9.2 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 17.3 / 17.4 / 52.0 | 10/3287 (0.3%) | 6.2 / 14.7 / 16.6 | 3288 | — |
| both swipe | 17.3 / 17.5 / 294.4 | 30/625 (4.8%) | 4.9 / 16.3 / 44.8 | 293 | 25.9 / 44.0 / 44.0 |
| both tab | 17.3 / 121.2 / 207.8 | 18/103 (17.5%) | 7.0 / 19.3 / 65.3 | 64 | — |
| both rest | — | — | — | 0 | — |
| day idle | 17.3 / 17.4 / 52.0 | 3/1651 (0.2%) | 9.0 / 14.9 / 16.6 | 1652 | — |
| day swipe | 17.3 / 34.5 / 173.1 | 16/316 (5.1%) | 5.5 / 16.4 / 44.8 | 146 | 26.4 / 44.0 / 44.0 |
| day tab | 17.3 / 121.2 / 121.3 | 11/70 (15.7%) | 7.2 / 20.6 / 65.3 | 43 | — |
| day rest | — | — | — | 0 | — |
| night idle | 17.3 / 17.4 / 52.0 | 7/1636 (0.4%) | 5.9 / 14.4 / 16.2 | 1636 | — |
| night swipe | 17.3 / 17.5 / 294.4 | 14/309 (4.5%) | 4.8 / 15.9 / 39.1 | 147 | 25.9 / 33.9 / 33.9 |
| night tab | 17.3 / 155.9 / 207.8 | 7/33 (21.2%) | 6.5 / 16.4 / 16.5 | 21 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 17.3 / 311.8 / 311.8 | 5/15 (33.3%) | 6.7 / 58.5 / 58.5 | 20 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 182 | 17.3 / 17.4 / 34.6 | 249.8 | 17.3 / 34.6 / 294.4 | 294.4 | 32.966 |
| night meditation | 183 | 17.3 / 17.4 / 34.4 | 240.8 | 17.3 / 121.3 / 138.4 | 138.4 | 22.714 |
| night patterns | 186 | 17.3 / 17.4 / 17.5 | 259.6 | 17.3 / 69.1 / 155.9 | 155.9 | 24.232 |
| night astral_projection | 182 | 17.3 / 17.4 / 34.7 | 274.2 | 17.3 / 69.2 / 173.3 | 173.3 | 13.771 |
| night sunsalutation | 183 | 17.3 / 17.4 / 52.0 | 228.1 | 17.3 / 17.4 / 34.6 | 34.6 | 25.832 |
| night taichi | 181 | 17.3 / 17.4 / 51.9 | 229.7 | 17.3 / 17.4 / 17.5 | 17.5 | 32.014 |
| night workout | 184 | 17.3 / 17.4 / 17.5 | 245.6 | 17.3 / 34.6 / 34.6 | 34.6 | 30.507 |
| night workout-short | 183 | 17.3 / 17.4 / 17.5 | 225.8 | 17.3 / 17.4 / 51.9 | 51.9 | 25.878 |
| night workout-custom | 181 | 17.3 / 17.4 / 52.0 | 225.4 | 17.3 / 34.7 / 51.9 | 51.9 | 33.88 |
| day whm | 181 | 17.3 / 17.4 / 52.0 | 258.2 | 17.3 / 103.9 / 138.5 | 138.5 | 26.4 |
| day meditation | 183 | 17.3 / 17.4 / 34.6 | 239.5 | 17.3 / 86.6 / 155.9 | 155.9 | 22.587 |
| day patterns | 187 | 17.3 / 17.4 / 17.4 | 228.8 | 17.3 / 51.7 / 155.9 | 155.9 | 24.674 |
| day astral_projection | 184 | 17.3 / 17.4 / 17.6 | 237.5 | 17.3 / 52.0 / 173.1 | 173.1 | 10.929 |
| day sunsalutation | 185 | 17.3 / 17.4 / 17.5 | 205.6 | 17.3 / 17.4 / 34.6 | 34.6 | 23.581 |
| day taichi | 187 | 17.3 / 17.4 / 17.6 | 213.7 | 17.3 / 17.4 / 17.5 | 17.5 | 37.91 |
| day workout | 183 | 17.3 / 17.4 / 34.7 | 222.4 | 17.3 / 34.6 / 51.9 | 51.9 | 26.723 |
| day workout-short | 187 | 17.3 / 17.4 / 17.5 | 216.7 | 17.3 / 34.5 / 34.6 | 34.6 | 30.093 |
| day workout-custom | 183 | 17.3 / 17.3 / 17.5 | 214.4 | 17.3 / 34.6 / 52.1 | 52.1 | 43.996 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 252.5 | 263.7 | 369.0–371.0 | 384.1–386.1 |
| night/tab/sunsalutation | 155.1 | 158.4 | 220.9–222.9 | 247.8–249.8 |
| night/tab/taichi | 137.7 | 137.7 | 186.3–188.3 | 209.9–211.9 |
| night/tab/workout | 153.0 | 154.2 | 200.4–202.4 | 225.8–227.8 |
| toggle-1 | 237.6 | 240.1 | 349.4–351.4 | 361.9–363.9 |
| day/tab/whm | 68.5 | 68.6 | 119.3–121.3 | 167.5–169.5 |
| day/tab/sunsalutation | 72.2 | 72.2 | 125.3–127.3 | 160.9–162.9 |
| day/tab/taichi | 89.8 | 89.8 | 123.7–125.7 | 149.9–151.9 |
| day/tab/workout | 32.5 | 32.8 | 70.7–72.8 | 81.4–83.4 |

14 native settles, 310 sliding swaps in the capture windows and 10 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 238.0 / 241.1 / 241.1 |
| Down to first sliding swap | 14 | 25.6 / 43.6 / 43.6 |
| Presentation gaps through settle | 270 | 17.3 / 17.4 / 34.6 |
| Sliding render to swap | 310 | 3.0 / 16.4 / 17.5 |
| Tree rebuild after release | 14 | 41.4 / 285.8 / 285.8 |
| Longest silence after settle | 14 | 138.4 / 294.4 / 294.4 |

PSS started at 265.6 MiB, reached 274.2 MiB in samples and ended at 219.1 MiB.

## Build 280

[Raw Moto timing data](moto-banners-280.json)

This ARMv7 build includes native terrain generation and the Android runner changes through `4991f21`. The first night swipe from Wim Hof rebuilt the tree in 78.2 ms, compared with 285.8 ms in build 277. The builds include several changes, so this comparison cannot isolate the contribution of assembly. Across the 18 animation windows, 9 of 3,298 presentation gaps exceeded 1.5 refresh periods. The reported refresh interval was 17.129 ms. The longest pauses occurred after the swipe had settled.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 57.1 | 2/180 | 7.6 / 9.7 / 34.5 | 411x515 |
| night meditation | 57.4 | 1/183 | 5.4 / 7.2 / 14.4 | 411x515 |
| night patterns | 57.7 | 0/182 | 4.3 / 6.3 / 12.8 | 411x515 |
| night astral_projection | 57.4 | 1/182 | 6.8 / 8.1 / 15.3 | 360x451 |
| night sunsalutation | 57.7 | 0/184 | 5.3 / 7.1 / 14.2 | 411x551 |
| night taichi | 57.7 | 0/185 | 5.3 / 7.0 / 13.2 | 411x515 |
| night workout | 57.7 | 0/185 | 5.6 / 7.3 / 15.2 | 411x515 |
| night workout-short | 57.7 | 0/184 | 4.9 / 6.7 / 12.5 | 411x515 |
| night workout-custom | 57.7 | 0/182 | 4.6 / 5.9 / 12.7 | 411x515 |
| day whm | 57.7 | 0/182 | 7.3 / 8.6 / 13.5 | 411x515 |
| day meditation | 57.7 | 0/183 | 5.2 / 6.4 / 11.1 | 411x515 |
| day patterns | 57.4 | 1/183 | 5.1 / 6.6 / 49.8 | 411x515 |
| day astral_projection | 56.8 | 3/181 | 6.5 / 9.0 / 40.4 | 360x451 |
| day sunsalutation | 57.7 | 0/186 | 5.7 / 7.1 / 17.2 | 411x551 |
| day taichi | 57.7 | 0/186 | 5.5 / 7.1 / 15.8 | 411x515 |
| day workout | 57.1 | 1/182 | 5.1 / 6.3 / 42.1 | 411x515 |
| day workout-short | 57.7 | 0/184 | 5.2 / 6.9 / 14.7 | 411x515 |
| day workout-custom | 57.7 | 0/184 | 5.4 / 6.9 / 16.7 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 17.3 / 17.4 / 52.0 | 9/3298 (0.3%) | 6.6 / 14.4 / 17.9 | 3297 | — |
| both swipe | 17.3 / 17.9 / 173.2 | 31/627 (4.9%) | 7.8 / 16.5 / 92.0 | 290 | 30.8 / 41.7 / 41.7 |
| both tab | 17.3 / 103.9 / 138.6 | 23/122 (18.9%) | 6.8 / 21.1 / 55.9 | 83 | — |
| both rest | — | — | — | 0 | — |
| day idle | 17.3 / 17.4 / 52.0 | 5/1651 (0.3%) | 6.9 / 14.6 / 16.7 | 1651 | — |
| day swipe | 17.3 / 34.5 / 173.2 | 16/315 (5.1%) | 8.7 / 16.7 / 36.0 | 145 | 33.8 / 38.4 / 38.4 |
| day tab | 17.3 / 103.9 / 138.6 | 13/70 (18.6%) | 6.1 / 23.9 / 55.9 | 53 | — |
| day rest | — | — | — | 0 | — |
| night idle | 17.3 / 17.4 / 34.7 | 4/1647 (0.2%) | 6.3 / 14.1 / 17.9 | 1646 | — |
| night swipe | 17.3 / 17.9 / 155.9 | 15/312 (4.8%) | 6.3 / 16.4 / 92.0 | 145 | 24.8 / 41.7 / 41.7 |
| night tab | 17.3 / 121.3 / 138.6 | 10/52 (19.2%) | 7.1 / 21.0 / 39.1 | 30 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 17.3 / 363.7 / 363.7 | 3/18 (16.7%) | 7.2 / 57.0 / 57.0 | 21 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 181 | 17.3 / 17.4 / 34.7 | 234.2 | 17.3 / 17.4 / 121.2 | 201.0 | 16.201 |
| night meditation | 184 | 17.3 / 17.4 / 34.6 | 225.7 | 17.3 / 104.0 / 155.7 | 155.7 | 23.821 |
| night patterns | 183 | 17.3 / 17.4 / 17.5 | 212.5 | 17.3 / 86.5 / 138.6 | 138.6 | 26.848 |
| night astral_projection | 183 | 17.3 / 17.4 / 34.7 | 229.7 | 17.3 / 86.6 / 155.9 | 155.9 | 22.94 |
| night sunsalutation | 185 | 17.3 / 17.4 / 17.5 | 194.2 | 17.3 / 17.4 / 34.6 | 34.6 | 33.253 |
| night taichi | 186 | 17.3 / 17.4 / 17.5 | 198.1 | 17.3 / 17.4 / 17.4 | 17.4 | 20.075 |
| night workout | 186 | 17.3 / 17.4 / 17.5 | 201.9 | 17.3 / 17.4 / 34.7 | 34.7 | 36.707 |
| night workout-short | 185 | 17.3 / 17.4 / 17.5 | 209.4 | 17.3 / 17.5 / 34.7 | 34.7 | 24.812 |
| night workout-custom | 183 | 17.3 / 17.4 / 17.5 | 191.2 | 17.3 / 17.4 / 51.9 | 51.9 | 41.701 |
| day whm | 183 | 17.3 / 17.4 / 17.4 | 211.5 | 17.3 / 86.7 / 173.2 | 173.2 | 38.449 |
| day meditation | 184 | 17.3 / 17.4 / 17.5 | 207.9 | 17.3 / 86.5 / 155.9 | 155.9 | 33.44 |
| day patterns | 184 | 17.3 / 17.4 / 34.6 | 197.7 | 17.3 / 86.6 / 138.6 | 138.6 | 23.077 |
| day astral_projection | 182 | 17.3 / 17.4 / 34.6 | 216.9 | 17.3 / 86.6 / 155.9 | 155.9 | 20.513 |
| day sunsalutation | 187 | 17.3 / 17.4 / 17.4 | 194.8 | 17.3 / 17.4 / 17.4 | 17.4 | 36.448 |
| day taichi | 187 | 17.3 / 17.4 / 17.7 | 186.8 | 17.3 / 17.4 / 17.6 | 17.6 | 33.802 |
| day workout | 183 | 17.3 / 17.4 / 52.0 | 191.4 | 17.3 / 34.5 / 34.7 | 34.7 | 30.757 |
| day workout-short | 185 | 17.3 / 17.4 / 17.5 | 202.4 | 17.3 / 34.7 / 34.7 | 34.7 | 34.301 |
| day workout-custom | 185 | 17.3 / 17.4 / 17.4 | 198.7 | 17.3 / 34.7 / 51.9 | 51.9 | 34.363 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 267.0 | 285.1 | 388.2–390.2 | 416.6–418.6 |
| night/tab/sunsalutation | 87.7 | 94.4 | 160.4–162.4 | 177.7–179.7 |
| night/tab/taichi | 61.8 | 61.8 | 102.6–104.6 | 115.5–117.5 |
| night/tab/workout | 74.0 | 76.5 | 115.3–117.3 | 161.3–163.3 |
| toggle-1 | 234.6 | 238.5 | 343.7–345.7 | 360.3–362.3 |
| day/tab/whm | 67.5 | 67.6 | 172.3–174.3 | 206.6–208.6 |
| day/tab/sunsalutation | 68.1 | 68.1 | 132.1–134.1 | 171.5–173.5 |
| day/tab/taichi | 54.8 | 54.8 | 90.5–92.5 | 105.8–107.8 |
| day/tab/workout | 28.4 | 28.4 | 66.5–68.5 | 68.0–70.0 |

14 native settles, 310 sliding swaps in the capture windows and 10 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.6 / 240.6 / 240.6 |
| Down to first sliding swap | 14 | 24.1 / 44.4 / 44.4 |
| Presentation gaps through settle | 271 | 17.3 / 17.4 / 17.9 |
| Sliding render to swap | 310 | 7.5 / 16.5 / 17.6 |
| Tree rebuild after release | 14 | 41.4 / 93.0 / 93.0 |
| Longest silence after settle | 14 | 138.6 / 201.0 / 201.0 |

PSS started at 239.3 MiB, reached 239.3 MiB in samples and ended at 191.7 MiB.

## Build 280, short transition loop

[Raw Moto timing data](moto-transitions-280.json)

Both the APK and ZX image matched the day and night run. All seven forward swipes and seven reverse swipes selected the expected cards. Short drags on Wim Hof and Workout kept the original selection.

16 native settles, 337 sliding swaps in the capture windows and 13 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 16 | 237.2 / 240.5 / 240.5 |
| Down to first sliding swap | 16 | 28.0 / 47.9 / 47.9 |
| Presentation gaps through settle | 301 | 17.3 / 17.4 / 34.7 |
| Sliding render to swap | 337 | 3.0 / 16.3 / 17.3 |
| Tree rebuild after release | 16 | 35.5 / 104.0 / 104.0 |
| Longest silence after settle | 16 | 86.5 / 190.6 / 190.6 |

## Build 281, rejected slide cache experiment

[Raw Moto timing data](moto-transitions-281.json) from the offline ARMv7 AOT debug package, Breeze `113781e0e`, Practice `61977f10` with `nativeMemo = []` added to the cached section in `slide()` after the Banner and caption calls. The local SDK moved from `442d7257f` to `c68bc4755` during the build. Three was `866f05937`. Use the embedded APK and image hashes for identification. Several inputs differ from 280, so these results cannot isolate a single change.

All seven forward and seven reverse swipes saved the expected selection. Both short drags retained their card but lacked a native settle marker. Exclude short drags from both builds for the comparison below. The first Wim Hof swipe took 111.5 ms to rebuild the tree and 31.5 ms in layout. Even the short Wim Hof drag incurred 30.4 ms of tree work and 50.5 ms of layout. The SDK carousel already rejects subthreshold releases before calling `onChange`. Trace invalidation in the native host after release.

| Same 14 card changes | 280 | 281 |
|---|---:|---:|
| Median first sliding swap, ms | 26.7 | 26.5 |
| Median tree rebuild, ms | 35.8 | 37.0 |
| Median longest silence after settle, ms | 104.1 | 121.3 |
| Worst silence after settle, ms | 190.6 | 190.5 |
| Starting PSS, MiB | 256.9 | 288.6 |
| Ending PSS, MiB | 180.4 | 235.6 |

The two PSS samples per build cannot establish peak memory. Starting PSS rose 12.3% and the landing pause persisted. Removed the experimental section cache. The APK was removed after the run.

14 native settles, 307 sliding swaps in the capture windows and 9 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.3 / 239.8 / 239.8 |
| Down to first sliding swap | 14 | 26.5 / 46.8 / 46.8 |
| Presentation gaps through settle | 271 | 17.3 / 17.4 / 17.5 |
| Sliding render to swap | 307 | 3.2 / 16.3 / 17.4 |
| Tree rebuild after release | 14 | 37.0 / 111.5 / 111.5 |
| Longest silence after settle | 14 | 121.3 / 190.5 / 190.5 |

## Build 282

The offline dual-ABI reference ran on the physical Moto e6 play (ARMv7).
The [18 windows](moto-transitions-282.json) include both directions, two
short drags and two taps. The test verified the saved card after every
swipe. The package was removed after the run.


14 native settles, 306 sliding swaps in the capture windows and 13 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.6 / 240.0 / 240.0 |
| Down to first sliding swap | 14 | 22.3 / 45.8 / 45.8 |
| Presentation gaps through settle | 270 | 17.3 / 17.4 / 34.7 |
| Sliding render to swap | 306 | 2.8 / 16.3 / 17.0 |
| Tree rebuild after release | 14 | 40.5 / 147.8 / 147.8 |
| Longest silence after settle | 14 | 103.8 / 190.5 / 190.5 |

## Build 283

The [same 18 windows](moto-transitions-283.json) used ZX carousel change
`7dfdc365d`, the ARM scan from `9dd5fc002` and experimental whole-slide
memoization in Practice. Both short drags kept the correct card and needed
zero tree or layout passes. Their longest silences fell from 69.2 and
69.2 ms to 34.4 and 34.7 ms. The comparison below excludes those two
cancellations and counts the full presentation interval that crosses the
end of motion. Median landing silence increased, so the app experiment
was withdrawn. These builds changed together and cannot isolate the cost
of a single change.

14 matching changes at 17.129 ms per refresh. Times are median / p95 / worst in ms.

| Measure | Before | After |
|---|---:|---:|
| Motion intervals | 17.3 / 17.4 / 34.7 | 17.3 / 17.4 / 17.7 |
| Longest gap across or after landing | 103.8 / 190.5 / 190.5 | 138.7 / 190.5 / 190.5 |
| Tree work per release | 40.5 / 147.8 / 147.8 | 34.6 / 145.1 / 145.1 |
| Layout work per release | 34.4 / 48.0 / 48.0 | 33.8 / 51.4 / 51.4 |


15 native settles, 323 sliding swaps in the capture windows and 13 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 15 | 237.7 / 240.5 / 240.5 |
| Down to first sliding swap | 15 | 25.0 / 44.7 / 44.7 |
| Presentation gaps through settle | 287 | 17.3 / 17.4 / 34.6 |
| Sliding render to swap | 323 | 2.5 / 15.9 / 17.3 |
| Tree rebuild after release | 14 | 34.6 / 145.1 / 145.1 |
| Longest silence after settle | 15 | 138.7 / 190.5 / 190.5 |

### Build 283 full run

The [47 windows](moto-banners-283.json) include all nine cards in light and dark mode with two rest checks.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 57.4 | 1/181 | 7.1 / 8.5 / 33.9 | 411x515 |
| night meditation | 57.7 | 0/183 | 4.9 / 6.3 / 12.3 | 411x515 |
| night patterns | 57.7 | 0/186 | 5.1 / 6.8 / 15.1 | 411x515 |
| night astral_projection | 57.1 | 2/181 | 6.6 / 8.3 / 16.2 | 360x451 |
| night sunsalutation | 57.7 | 0/183 | 5.3 / 6.8 / 14.3 | 411x551 |
| night taichi | 57.7 | 0/184 | 5.1 / 6.8 / 15.0 | 411x515 |
| night workout | 57.7 | 0/181 | 3.7 / 4.3 / 8.9 | 411x515 |
| night workout-short | 57.7 | 0/185 | 5.2 / 6.9 / 15.8 | 411x515 |
| night workout-custom | 57.7 | 0/185 | 5.2 / 6.9 / 13.7 | 411x515 |
| day whm | 57.4 | 1/182 | 7.2 / 8.1 / 14.2 | 411x515 |
| day meditation | 57.7 | 0/183 | 5.0 / 6.9 / 13.1 | 411x515 |
| day patterns | 57.7 | 0/183 | 4.8 / 6.4 / 12.0 | 411x515 |
| day astral_projection | 57.4 | 1/182 | 6.8 / 8.8 / 16.8 | 360x451 |
| day sunsalutation | 57.7 | 0/185 | 5.6 / 6.8 / 13.7 | 411x551 |
| day taichi | 56.8 | 2/183 | 5.3 / 6.7 / 50.0 | 411x515 |
| day workout | 57.7 | 0/184 | 5.1 / 6.4 / 13.2 | 411x515 |
| day workout-short | 57.1 | 1/182 | 5.1 / 6.8 / 47.9 | 411x515 |
| day workout-custom | 57.7 | 0/185 | 5.2 / 7.0 / 12.8 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 17.3 / 17.4 / 52.0 | 8/3298 (0.2%) | 6.4 / 14.6 / 16.7 | 3299 | — |
| both swipe | 17.3 / 17.5 / 190.5 | 30/622 (4.8%) | 5.0 / 16.0 / 28.5 | 283 | 26.6 / 45.7 / 45.7 |
| both tab | 17.3 / 86.6 / 155.9 | 21/130 (16.2%) | 6.4 / 19.7 / 66.1 | 90 | — |
| both rest | — | — | — | 0 | — |
| day idle | 17.3 / 17.4 / 52.0 | 5/1649 (0.3%) | 6.4 / 14.7 / 16.3 | 1650 | — |
| day swipe | 17.3 / 17.5 / 190.5 | 15/317 (4.7%) | 4.9 / 15.9 / 28.5 | 144 | 27.9 / 45.7 / 45.7 |
| day tab | 17.3 / 86.6 / 121.3 | 12/78 (15.4%) | 5.9 / 20.2 / 43.4 | 55 | — |
| day rest | — | — | — | 0 | — |
| night idle | 17.3 / 17.4 / 34.7 | 3/1649 (0.2%) | 6.3 / 14.6 / 16.7 | 1649 | — |
| night swipe | 17.3 / 17.5 / 173.4 | 15/305 (4.9%) | 5.3 / 16.0 / 27.7 | 139 | 25.4 / 40.6 / 40.6 |
| night tab | 17.3 / 104.0 / 155.9 | 9/52 (17.3%) | 6.4 / 17.8 / 66.1 | 35 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 17.3 / 294.6 / 311.9 | 4/21 (19.0%) | 9.8 / 22.8 / 45.6 | 23 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 182 | 17.3 / 17.4 / 34.6 | 265.1 | 17.3 / 17.5 / 138.5 | 186.7 | 31.462 |
| night meditation | 184 | 17.3 / 17.4 / 17.5 | 250.8 | 17.3 / 103.8 / 155.8 | 155.8 | 27.554 |
| night patterns | 187 | 17.3 / 17.4 / 17.5 | 242.0 | 17.3 / 103.9 / 173.4 | 173.4 | 25.42 |
| night astral_projection | 182 | 17.3 / 17.4 / 34.7 | 263.2 | 17.3 / 103.9 / 173.3 | 173.3 | 21.629 |
| night sunsalutation | 184 | 17.3 / 17.4 / 17.6 | 234.3 | 17.3 / 34.6 / 34.6 | 34.6 | 20.168 |
| night taichi | 185 | 17.3 / 17.4 / 17.5 | 231.6 | 17.3 / 17.4 / 34.7 | 34.7 | 26.4 |
| night workout | 182 | 17.3 / 17.4 / 17.4 | 238.1 | 17.3 / 34.6 / 52.0 | 52.0 | 25.165 |
| night workout-short | 186 | 17.3 / 17.4 / 17.6 | 238.6 | 17.3 / 17.4 / 34.7 | 34.7 | 22.724 |
| night workout-custom | 186 | 17.3 / 17.4 / 17.5 | 247.3 | 17.3 / 34.6 / 34.7 | 40.6 | 40.59 |
| day whm | 183 | 17.3 / 17.4 / 34.6 | 241.3 | 17.3 / 52.0 / 138.6 | 138.6 | 23.116 |
| day meditation | 184 | 17.3 / 17.4 / 17.4 | 234.8 | 17.3 / 51.9 / 190.5 | 190.5 | 26.645 |
| day patterns | 184 | 17.3 / 17.4 / 17.5 | 225.6 | 17.3 / 52.0 / 138.6 | 138.6 | 32.939 |
| day astral_projection | 183 | 17.3 / 17.4 / 34.6 | 234.7 | 17.3 / 86.6 / 173.2 | 173.2 | 30.211 |
| day sunsalutation | 186 | 17.3 / 17.4 / 17.5 | 206.7 | 17.3 / 17.4 / 17.4 | 17.4 | 26.626 |
| day taichi | 184 | 17.3 / 17.4 / 52.0 | 208.6 | 17.3 / 17.4 / 17.5 | 17.5 | 27.888 |
| day workout | 185 | 17.3 / 17.4 / 17.5 | 216.5 | 17.3 / 17.4 / 103.9 | 103.9 | 29.457 |
| day workout-short | 183 | 17.3 / 17.4 / 52.0 | 215.4 | 17.3 / 17.4 / 34.7 | 34.7 | 19.791 |
| day workout-custom | 186 | 17.3 / 17.4 / 17.5 | 224.8 | 17.3 / 17.5 / 34.6 | 45.7 | 45.742 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 219.7 | 221.5 | 310.7–312.7 | 336.4–338.4 |
| night/tab/sunsalutation | 88.9 | 99.2 | 173.0–175.0 | 195.9–197.9 |
| night/tab/taichi | 62.4 | 62.4 | 102.6–104.6 | 142.2–144.2 |
| night/tab/workout | 73.7 | 75.2 | 118.4–120.4 | 153.0–155.0 |
| toggle-1 | 236.7 | 239.9 | 330.4–332.4 | 372.7–374.7 |
| day/tab/whm | 65.8 | 65.8 | 113.4–115.4 | 125.3–127.3 |
| day/tab/sunsalutation | 68.6 | 68.7 | 117.5–119.5 | 160.0–162.0 |
| day/tab/taichi | 54.7 | 54.7 | 95.6–97.6 | 136.1–138.1 |
| day/tab/workout | 27.1 | 27.1 | 64.0–66.0 | 84.5–86.5 |

14 native settles, 308 sliding swaps in the capture windows and 8 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.7 / 240.6 / 240.6 |
| Down to first sliding swap | 14 | 27.2 / 41.7 / 41.7 |
| Presentation gaps through settle | 270 | 17.3 / 17.4 / 17.5 |
| Sliding render to swap | 308 | 2.8 / 16.2 / 17.4 |
| Tree rebuild after release | 14 | 49.9 / 110.3 / 110.3 |
| Longest silence after settle | 14 | 138.6 / 190.5 / 190.5 |

PSS started at 264.7 MiB, reached 265.1 MiB in samples and ended at 210.6 MiB.

## Build 284

The [18 gestures](moto-transitions-284.json) use the same ZX image as 282. The retained short-drag path removed both tree and layout calls during the two cancellations.


14 native settles, 313 sliding swaps in the capture windows and 12 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.9 / 238.4 / 238.4 |
| Down to first sliding swap | 14 | 24.3 / 31.4 / 31.4 |
| Presentation gaps through settle | 279 | 17.3 / 17.4 / 17.9 |
| Sliding render to swap | 313 | 2.5 / 12.2 / 16.9 |
| Tree rebuild after release | 14 | 34.0 / 135.6 / 135.6 |
| Longest silence after settle | 14 | 138.6 / 173.4 / 173.4 |

### Full run in both themes

The [full capture](moto-banners-284.json) covers both themes. See the [matching gesture comparison](practice-phones.md#swipe-comparisons) for the same ZX image on both phones.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| night whm | 57.4 | 1/181 | 7.2 / 8.8 / 17.5 | 411x515 |
| night meditation | 57.7 | 0/182 | 4.7 / 6.4 / 12.0 | 411x515 |
| night patterns | 57.7 | 0/186 | 5.0 / 7.1 / 15.2 | 411x515 |
| night astral_projection | 57.7 | 0/183 | 6.2 / 7.9 / 14.0 | 360x451 |
| night sunsalutation | 57.7 | 0/184 | 5.4 / 7.1 / 15.4 | 411x551 |
| night taichi | 57.7 | 0/186 | 5.4 / 7.0 / 17.1 | 411x515 |
| night workout | 57.7 | 0/183 | 5.0 / 6.2 / 13.4 | 411x515 |
| night workout-short | 57.1 | 2/182 | 5.3 / 7.0 / 45.6 | 411x515 |
| night workout-custom | 57.7 | 0/185 | 5.9 / 7.5 / 15.9 | 411x515 |
| day whm | 57.1 | 1/179 | 7.1 / 8.2 / 37.8 | 411x515 |
| day meditation | 57.7 | 0/185 | 6.2 / 7.2 / 16.2 | 411x515 |
| day patterns | 57.4 | 1/184 | 5.7 / 7.6 / 17.1 | 411x515 |
| day astral_projection | 57.4 | 1/182 | 6.3 / 7.6 / 13.3 | 360x451 |
| day sunsalutation | 57.1 | 1/182 | 5.3 / 6.8 / 48.5 | 411x551 |
| day taichi | 57.4 | 1/185 | 5.2 / 6.8 / 13.0 | 411x515 |
| day workout | 57.7 | 0/185 | 5.9 / 7.1 / 13.8 | 411x515 |
| day workout-short | 57.7 | 0/183 | 4.8 / 5.7 / 10.8 | 411x515 |
| day workout-custom | 57.1 | 1/183 | 5.5 / 7.2 / 51.8 | 411x515 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 17.3 / 17.4 / 52.0 | 9/3300 (0.3%) | 7.1 / 14.6 / 26.5 | 3302 | — |
| both swipe | 17.3 / 17.5 / 190.7 | 30/624 (4.8%) | 6.3 / 16.4 / 40.1 | 288 | 26.6 / 47.8 / 47.8 |
| both tab | 17.3 / 86.6 / 121.2 | 22/129 (17.1%) | 6.2 / 18.9 / 56.1 | 86 | — |
| both rest | — | — | — | 0 | — |
| day idle | 17.3 / 17.4 / 52.0 | 6/1648 (0.4%) | 7.8 / 14.8 / 26.5 | 1650 | — |
| day swipe | 17.3 / 34.5 / 173.3 | 16/314 (5.1%) | 6.2 / 16.4 / 40.1 | 146 | 24.6 / 47.8 / 47.8 |
| day tab | 17.3 / 86.6 / 104.0 | 13/77 (16.9%) | 6.0 / 20.4 / 56.1 | 49 | — |
| day rest | — | — | — | 0 | — |
| night idle | 17.3 / 17.4 / 34.7 | 3/1652 (0.2%) | 6.8 / 14.5 / 19.5 | 1652 | — |
| night swipe | 17.3 / 17.5 / 190.7 | 14/310 (4.5%) | 6.3 / 16.5 / 35.7 | 142 | 30.5 / 42.6 / 42.6 |
| night tab | 17.3 / 104.0 / 121.2 | 9/52 (17.3%) | 6.3 / 18.8 / 51.5 | 37 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 17.3 / 277.1 / 346.5 | 4/20 (20.0%) | 8.4 / 22.6 / 60.5 | 23 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| night whm | 182 | 17.3 / 17.4 / 34.6 | 269.5 | 17.3 / 17.4 / 156.0 | 167.6 | 32.07 |
| night meditation | 183 | 17.3 / 17.4 / 17.6 | 257.2 | 17.3 / 69.2 / 190.5 | 190.5 | 25.94 |
| night patterns | 187 | 17.3 / 17.4 / 17.5 | 248.4 | 17.3 / 69.3 / 173.2 | 173.2 | 26.329 |
| night astral_projection | 184 | 17.3 / 17.4 / 17.5 | 259.2 | 17.3 / 51.9 / 190.7 | 190.7 | 26.567 |
| night sunsalutation | 185 | 17.3 / 17.4 / 17.5 | 225.2 | 17.3 / 17.4 / 34.6 | 34.6 | 30.904 |
| night taichi | 187 | 17.3 / 17.4 / 17.5 | 212.8 | 17.3 / 17.5 / 17.7 | 17.7 | 31.91 |
| night workout | 184 | 17.3 / 17.4 / 17.5 | 229.2 | 17.3 / 17.4 / 34.6 | 34.6 | 21.939 |
| night workout-short | 183 | 17.3 / 17.4 / 34.7 | 228.5 | 17.3 / 17.5 / 52.0 | 52.0 | 30.476 |
| night workout-custom | 186 | 17.3 / 17.4 / 17.5 | 240.9 | 17.3 / 34.6 / 34.6 | 42.6 | 42.556 |
| day whm | 180 | 17.3 / 17.4 / 52.0 | 229.4 | 17.3 / 103.9 / 155.9 | 155.9 | 30.753 |
| day meditation | 186 | 17.3 / 17.4 / 17.4 | 226.9 | 17.3 / 69.2 / 173.3 | 173.3 | 22.173 |
| day patterns | 185 | 17.3 / 17.4 / 34.6 | 220.7 | 17.3 / 51.9 / 138.6 | 138.6 | 26.673 |
| day astral_projection | 183 | 17.3 / 17.4 / 34.5 | 233.4 | 17.3 / 121.2 / 138.6 | 138.6 | 9.724 |
| day sunsalutation | 183 | 17.3 / 17.4 / 51.9 | 194.4 | 17.3 / 17.4 / 17.4 | 17.4 | 22.128 |
| day taichi | 186 | 17.3 / 17.4 / 34.6 | 196.4 | 17.3 / 17.4 / 34.6 | 34.6 | 29.779 |
| day workout | 186 | 17.3 / 17.4 / 17.4 | 207.5 | 17.3 / 17.4 / 34.7 | 34.7 | 24.603 |
| day workout-short | 184 | 17.3 / 17.4 / 17.4 | 202.8 | 17.3 / 34.6 / 52.0 | 52.0 | 22.133 |
| day workout-custom | 184 | 17.3 / 17.4 / 51.9 | 202.7 | 17.3 / 34.5 / 34.7 | 47.8 | 47.84 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 208.4 | 210.2 | 293.8–295.8 | 320.2–322.2 |
| night/tab/sunsalutation | 80.3 | 83.2 | 154.2–156.3 | 171.6–173.6 |
| night/tab/taichi | 62.2 | 62.4 | 102.4–104.4 | 159.9–161.9 |
| night/tab/workout | 72.9 | 73.0 | 113.3–115.3 | 148.5–150.5 |
| toggle-1 | 236.2 | 237.7 | 338.8–340.8 | 384.2–386.2 |
| day/tab/whm | 66.7 | 66.7 | 114.8–116.8 | 142.2–144.2 |
| day/tab/sunsalutation | 72.7 | 72.7 | 139.9–141.9 | 156.8–158.8 |
| day/tab/taichi | 54.4 | 54.4 | 89.9–91.9 | 130.1–132.1 |
| day/tab/workout | 60.1 | 60.2 | 94.3–96.3 | 115.1–117.2 |

14 native settles, 306 sliding swaps in the capture windows and 10 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 237.7 / 239.5 / 239.5 |
| Down to first sliding swap | 14 | 25.4 / 38.9 / 38.9 |
| Presentation gaps through settle | 270 | 17.3 / 17.4 / 34.7 |
| Sliding render to swap | 306 | 3.4 / 16.5 / 17.3 |
| Tree rebuild after release | 14 | 41.8 / 109.4 / 109.4 |
| Longest silence after settle | 14 | 138.6 / 190.7 / 190.7 |

PSS started at 265.8 MiB, reached 269.5 MiB in samples and ended at 208.8 MiB.

## Build 286 with per-capture and EGL times

[Raw timing records](moto-transitions-286.json) cover 18 windows including 14
card changes. The display ran at 17.129 ms per refresh. The redesigned Lumi
and model assets differ from build 284, so the change in medians cannot be
attributed to one renderer change.

The longest gap in `night/swipe/meditation` was 207.7 ms. Capture 1086 was
displayed 128.5 ms after release. Captures 1087 through 1095 were each taken
within 0.2 ms of being queued, but none swapped. Capture 1096 displayed at
336.3 ms. Seven texture decodes ran in this gesture window. Seven of eight
Meditation changes decoded textures, including reverse swipes. None of the
six Workout changes did. The next SDK investigation should distinguish
unchanged retained frames from a deferred draw and check texture eviction
before changing the render queue or enlarging a cache.

14 native settles, 301 sliding swaps in the capture windows and 15 Three draws through the scheduled end of motion.

| Phase | Samples | Median / p95 / worst ms |
|---|---:|---|
| Native down to up | 14 | 235.0 / 237.9 / 237.9 |
| Down to first sliding swap | 14 | 24.4 / 47.5 / 47.5 |
| Presentation gaps through settle | 270 | 17.3 / 17.4 / 34.7 |
| Sliding render to swap | 301 | 2.8 / 13.3 / 17.5 |
| Tree rebuild after release | 14 | 33.2 / 131.2 / 131.2 |
| Longest silence after settle | 14 | 104.0 / 207.7 / 207.7 |
