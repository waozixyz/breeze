# Practice touch checks on Moto e6 play

## December 26, 2026

[Raw input, SurfaceFlinger, UI and swap observations](moto-practice-touch.json)
from the offline ARMv7 Breeze `89a698ebf` debug build, Practice `5329cede`.
The local Practice checkout also had the test-only `f2b5705e` by the time
revisions were recorded. Other embedded apps matched the Breeze manifest.
The development SDK and Three checkouts are recorded separately from those
pins. APK and image hashes identify the measured build. USB power, battery
100%, battery temperature 31 °C, reported refresh period 17.129153 ms.
The thermal service returned no data. The disposable install was removed.

Use `sh android/build.sh build` with the [timing flags](moto-salutation-start.md#full-breeze-shortcut-on-the-moto-2026-12-26),
then `python3 -B benchmarks/moto-practice-touch.py build/new-touch-run`.
The driver uses the Moto lock and refuses an existing test profile. It verifies
the installed APK hash and saves local screenshots after the measurement windows.

### First swipes

Four horizontal drags advanced the banner and saved the expected selections.
The vertical drag moved the actual Tai Chi Lessons list from the two character
choices to Warm-up through Hand shapes. The dialog stayed open. All five
settled screens were checked visually.

| Gesture | First eligible presentation after native down (ms) | Release dispatch (ms) | Largest presentation gap in 450 ms after release (ms) |
| --- | ---: | ---: | ---: |
| Meditation | 52.70 | 0.27 | 69.29 |
| Patterns | 60.26 | 0.48 | 69.25 |
| Astral Projection | 14.66 | 0.34 | 52.21 |
| Wim Hof | 75.72 | 0.45 | 34.75 |
| Lessons | 103.52 | 1.89 | 17.40 |

The presentation filter skips known pre-touch ready fences. It cannot identify
which frame first moved. Gaps use consecutive app presentations inside the
window starting at the lower event timestamp bound. Dispatch measures input
handling only. The page-selection callback runs later. The last three releases
had no attributable input swap, so their input-to-swap latency remains unknown.

### Yoga Start

The first tap followed a tab change. Two process restarts retained the saved
Yoga selection and OS caches. The tap hit the actual Start button each time.
All three post-tap screenshots showed the default standing figure, mat, first
instruction and pause control. The first nonempty draw had 31 meshes at 664×790.

| Tap | Dispatch (ms) | Input to first associated swap (ms) | Input to populated draw swap (ms) | Shader worker (ms) |
| --- | ---: | ---: | ---: | ---: |
| Tab change | 72.16 | 125.58–127.58 | 385.66–387.67 | 152.84 |
| Restart 1 | 147.09 | 292.92–294.92 | 675.01–677.02 | 178.48 |
| Restart 2 | 70.38 | 145.13–147.14 | 556.78–558.79 | 229.26 |

All three first associated swaps exceeded 100 ms. The largest consecutive
presentation gaps in the first 450 ms were 121.26, 207.86 and 155.88 ms.
The first restart spent 117.97 ms in a tree update starting about 54 ms after
input, before the shader worker started. UI spans overlap. These measurements
cannot establish the first visible correct pose or isolate an optimization.
The earlier shortcut bypassed Start and used a different time origin.

### Breathing shortcut regression

Run the same driver with a new output directory and `--counter whm` or
`--counter patterns`. It seeds only the disposable guest with the Lotus
appearance and obsolete `center: 1` preference. Review the captured digits
and circle across phase changes. On this initial APK, the Wim Hof shortcut
exited before the first sample. Ziran rejected the live image source and
Android aborted on the render thread. The carousel and Yoga measurements
above came from a separate clean install of that same APK.
