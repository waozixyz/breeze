# Practice touch checks on Moto e6 play

## Moto 280 and 281 on December 28, 2026

[Build 280](moto-yoga-280.json) matches the [banner loop](moto-banners.md#build-280-short-transition-loop) by APK and image hash. The offline ARMv7 driver checked the installed APK and removed each profile. Each row covers Start through two seconds after the first populated 664×790 runner swap. The continuous gap uses presentations across the draw and swap boundaries. For example, the last restart had a 156 ms gap that would be split between phases if the swap counted as a visible update. Times are in ms.

| Build and Start | Dispatch CPU | Longest tree | First populated swap | Longest silence before draw | Longest silence in next 2 s | Continuous gap |
|---|---:|---:|---:|---:|---:|---:|
| 280 from tab | 75.28 | 63.40 | 123.35–125.36 | 66.17 | 138.55 | 138.55 |
| 280 restart 1 | 75.98 | 60.17 | 171.14–173.15 | 115.75 | 52.00 | 138.54 |
| 280 restart 2 | 84.87 | 66.77 | 223.97–225.98 | 124.86 | 52.03 | 155.89 |
| 281 from tab | 73.10 | 59.51 | 137.48–139.49 | 67.83 | 103.92 | 103.92 |
| 281 restart 1 | 76.03 | 60.00 | 175.88–177.88 | 119.64 | 52.06 | 155.97 |
| 281 restart 2 | 77.00 | 59.90 | 182.00–184.01 | 96.12 | 52.02 | 121.22 |

[Build 281](moto-yoga-281.json) used the [experimental slide cache](moto-banners.md#build-281-rejected-slide-cache-experiment) and the monotonic Yoga clock. The first observed presentation on the Lessons drag took 72.27 ms. The worst continuous gap across Yoga startup was within 0.1 ms of 280. The traces cover a settled card and two process restarts per build. They do not measure the 249/251 ms dwell boundary or a same-process restart. Both builds missed the 50 ms gap target.

On 280, both process restarts had a second tree build of about 30 ms before draw. All four card changes persisted. The first observed presentation after the Tai Chi Lessons drag began took 69.37 ms. The settled dialog moved from Posture and breathing to Stances through Lesson 2. The Yoga screenshot showed the standing guide, cue and controls. With session music disabled, only the two voice-enabled launches showed Android playback. No shader link was recorded starting between Start and first draw. These traces cannot identify the displayed pose, upload costs or audible cue onset.

Run `python3 -B benchmarks/moto-practice-stages.py benchmarks/moto-yoga-280.json` to recompute the intervals. `python3 -B benchmarks/check-practice-stages.py` checks coverage, runner dimensions, APK identity and playback controls.

## Yoga startup and narration on December 27, 2026

[Raw measurements and build identity](moto-yoga-playback.json) cover a fresh
ARMv7 debug-signed offline build with input and frame timing enabled. Breeze
`07a8507ea` used Practice `fe85715a`, before the Workout notice change.
The local development SDK included work in progress. The recorded checkout
heads and lock pins differ. Use the APK and ZX hashes to identify the run.
USB power, 100% battery at 33 °C, 17.129153 ms reported refresh period.
The thermal service returned no readings.

Run `python3 -B benchmarks/moto-practice-touch.py build/new-yoga-run --yoga-check`
with the instrumented test package. The driver holds the shared Moto lock across
four disposable installs. All were removed. Recompute startup stages offline with
`python3 -B benchmarks/moto-practice-stages.py benchmarks/moto-yoga-playback.json`.

All four carousel selections persisted. The Tai Chi Lessons swipe moved from
the character choices to Warm-up through Hand shapes with the dialog still open.
The Yoga Start measurements below use the default guide. All times are in ms.

| Start | Dispatch CPU | Longest tree | First populated swap after tap | Largest pre-draw presentation gap | Largest gap in next 2 s |
| --- | ---: | ---: | ---: | ---: | ---: |
| From tab | 134.90 | 113.42 | 593.80–595.81 | 207.98 | 103.92 |
| Process restart 1 | 122.19 | 96.77 | 572.52–574.53 | 190.49 | 103.94 |
| Process restart 2 | 124.83 | 96.86 | 555.20–557.21 | 207.78 | 103.96 |

All three draws had 31 meshes at 664×790. Each trace covered two full seconds
after the swap. Shader work began 375–384 ms after the tap, well after the
initial dispatch. Startup and frame gaps remain above target. The December 26
build used different inputs, so these runs cannot establish a speedup.
Settled screenshots showed the expected guide, cue and three controls in each
run. The swap cannot establish when the first correct pose reached the display.

Three separate shortcut launches compared narration with session music off.
During seven seconds of Android audio polling filtered to the test UID and PID,
each enabled guide yielded 14 started and 11 stopped samples and one AudioTrack
start call. The disabled control yielded no player states or stream calls.
These observations establish playback activity. Audibility, cue content and
synchronization with the pose still require separate checks.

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

### Where the delay occurs

`python3 -B benchmarks/moto-practice-stages.py` reads the committed trace
without a device. It also accepts a new run’s `touch.json`. All intervals
are in milliseconds. Each tree span lies between the tap and the populated
draw. The shader start range accounts for uncertainty in the tap timestamp.

| Tap | Dispatch CPU | Longest tree update | Shader start | Swaps during shader work | Shader end to draw | Largest presentation gap before draw | Largest gap after swap | Observed after swap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tab change | 67.93 | 54.61 | 193.58–195.59 | 3 | 33.86 | 121.26 | 86.61 | 1413.00 |
| Restart 1 | 146.35 | 117.97 | 450.52–452.53 | 6 | 40.96 | 207.86 | 104.04 | 1141.90 |
| Restart 2 | 70.13 | 55.08 | 279.75–281.76 | 7 | 43.41 | 155.88 | 69.28 | 1175.07 |

The largest pre-draw gaps ended before shader work began in every trial.
All three dispatches spent most of their time on CPU. The gap measurements
use consecutive app presentations wholly within each interval. The second
interval starts at the populated swap return. The recording ends short of
two seconds after that swap in every case. These logs cannot distinguish
model copies, mesh construction, texture upload or GPU readback costs.

### Breathing shortcut regression

Run the same driver with a new output directory and `--counter whm` or
`--counter patterns`. It seeds only the disposable guest with the Lotus
appearance and obsolete `center: 1` preference. Review the captured digits
and circle across phase changes. On this initial APK, the Wim Hof shortcut
exited before the first sample. Ziran rejected the live image source and
Android aborted on the render thread. The carousel and Yoga measurements
above came from a separate clean install of that same APK.

### Corrected native image on Moto

Breeze `bb88f8b69` with Practice `37821a95`, SDK `9ce74a2e0` at build start
and Three `eb7222b9` used the same offline debug flags. The installed APK
SHA-256 was `0a86e19dcc35f6413383668faf103fd206e7554ed51169a56039f8965d2f0a3a`.
The embedded ZX SHA-256 was `7d9bbf6fbcf63d1058d4134d9d4c6631500971c70fb69029cb12d77c5bd2bd9d`.
The Moto was USB powered at 100% and 32 °C battery temperature.

Both shortcut tests completed in fresh profiles. Each captured 20 samples
at one-second intervals from seconds 3 through 22. After the last preparation
digit, Wim Hof showed 0 through the first breath, then 1, 2 and 3 without a
seconds suffix. Breathing Patterns counted down through Inhale, Hold in,
Exhale and Hold out, then entered the second cycle. The orange Lotus and
ring appeared in every sample. Sampling cannot rule out a missing frame
between captures. Each run verified removal of its disposable package.

A separate private Linux run reported by the Practice renderer maintainer
used `tests/banner-frames.py` at `db497b7e`. All 3,842 frame lookups resolved
across Classic and legacy Lotus with the ring hidden, including 16 phase
changes. This checks the native image handle independently of Moto sampling.

Run the driver with `--astral` and a new output folder for the first lesson.
A reverse swipe saved Astral Projection. Both figures fit the centered banner.
Choose Lesson opened the illustrated list and Start Practice opened Foundation
Touch. At 0:03 and 0:06 the two 3D figures, instruction and controls were
visible, with the light and upper figure moving. The clean offline guest saw
a voice download prompt that cleared by the second sample. This run did not
verify audible narration or completion of the 20-minute lesson.

### Two-second observation window

Build 280 can exhaust the latency ring during a swipe and a 1.65 s wait.
Read it one second after input, then twice more at 1.2 s intervals for taps.
Only a populated 664×790 portrait runner draw strictly after the tap window
qualifies. This excludes the 411 px banner surface. The driver
rejects empty or disjoint histories. Run `python3 -B benchmarks/check-practice-stages.py`
from Breeze for offline checks. `full_two_seconds` requires a presentation at
or beyond the deadline. `longest_observed_silence_ms` includes the portions
of presentation gaps inside the window, including both edges. It cannot
identify the content of a frame. All three December 26 samples remain partial
(1413.00, 1141.90 and 1175.07 ms). New device measurements are pending.

### Guide selection and startup boundaries

For ordinary touch trials use separate new folders and `--character 0` or
`--character 1`. The latter seeds only the guest's `sun_character` before
launch. Check the captured Start frames against the requested guide in
`identity.json`. The combined `--yoga-check` still times the default guide.

`pre_draw_silence_ms` includes the intervals from the latest possible input
time to the first presentation and from the last presentation to draw. With
no intervening presentation it covers that whole interval. Reprocessing the
December 27 trace gives 207.98, 190.49 and 207.78 ms. The first presentations
strictly after the input interval and before draw were 33.12–35.13,
73.35–75.37 and 72.60–74.61 ms after input. They may show old content.
These are timing bounds only. They do not establish visible response or pose.
