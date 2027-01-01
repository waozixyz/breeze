# Moto e6 play walkthrough with two years of history

On 30 December 2026 the first Statistics tap blocked dispatch for 43.806 s.
Two further gestures queued. Grouping day records by habit cut dispatch to
2.752 s. Limiting overview calculations to the 30 days shown cut it to 574 ms.
Indexing live habits for Shop cut its dispatch from 9.536 s to 975 ms.
These are individual observations on a physical Android 9 phone. Neither
screen reached the 100 ms first-response target on first use.

## Conditions

Use a disposable offline ARMv7 AOT timing package on a 720 × 1560 Moto.
Check that its package ID is absent before installation. Verify the installed
APK hash and lack of Internet permission. Complete the English guest tour.
With the app stopped, seed `fixture(template, 200)` from `moto-habits.py`
using the original guest file. Seed 7 selects 87,833 completions in 730 days.
Seed Lists v2 with 100 projects of 100 tasks each in index order. Mark every
fourth task done and put “Check supplies” on zero-based multiples of five.
The stored inputs were 13,635,414 and 1,530,822 bytes respectively.
Keep that guest across updates. Use real Android taps, text, Back and swipes.

| Build | Breeze | APK SHA-256 |
| --- | --- | --- |
| 310 | 74d59e06e | `7fdc8d1cc5316b1012a91cab7b887f36ae6bf72c1d9480732981f3922ed6c3b1` |
| 311 | 73e794eef | `caa3758574ddb2b419a9cfad0977fb031c76bec330fab965a18a0088b49f033b` |
| 312 | 9dc47c00f | `b1f5306166f642ab94a3ce7e2c0972aeeb78136c9c52ced8f457134db6199bf0` |
| 313 | 0505188cf | `16c5eebc4d1e8aa1418da178099561488e9935cde75a12aac0e83630b8f3c734` |

Builds used local module links. For dispatch use the duration of the input
handler. For response use `present_bounds` on the first linked swap and
SurfaceFlinger presentations. The refresh period reported was 17.129 ms.
Response does not prove all content is ready. Gaps are between presentations
in the first 1.5 s from input. Static content and sleeping timers can leave
long gaps without a stall. The 50 ms limit applies to continuous motion.

## Practice on build 310

| Start | Response (ms) | Largest observed gap (ms) | Interaction |
| --- | ---: | ---: | --- |
| Guided breathing | 218–220 | 139 | Skin picker, pause, resume, advance and exit |
| Meditation | 126–128 | 970 | Added a minute, paused and exited. Timer updates about once a second |
| Breathing patterns | 112–114 | 69 | Switched to 4-7-8, cancelled exit, then left |
| Astral | 289–291 | 104 | Foundation Touch advanced with offline narration warning |
| Yoga | 179–181 | 121 | Next pose, pause, exit and repeat |
| Yoga repeat | 108–110 | 69 | Same guide |
| Yoga other guide | 117–119 | 52 | Changed guide and started again |
| Tai Chi | 176–179 | 104 | Changed views and guides, finished 48 s and 67 s foundation steps |
| Seven-minute workout | 192–194 | 121 | Pause, resume, advance and discard |
| Three-minute workout | 132–134 | 87 | Advanced to the end and saved 61 s |
| Custom workout | 138–140 | 104 | Created Morning, finished 35 s, saw minimum-duration notice |

A 52 s follow-along in lesson 3 also finished on build 311. A single step
does not count as a finished lesson. Build 312 kept Morning with its corrected
“Exercises (1)” label. On build 313 the title of step 7 in lesson 3 fit on
one line with duration underneath and its completion mark intact. Previously
the words stacked vertically. These checks do not cover every duration.

## Data and navigation

On build 310 Habits opened in 161–163 ms empty and 306–308 ms seeded.
Checking the first two habits took 88–90 and 65–67 ms. Opening an individual
habit after flinging took 946–948 ms. Statistics showed 3,492 completions.
On 311 removing yesterday from the first habit changed its streak from 3
to 1. After renaming it to Fixture 1Walk, Shop showed that name and Fixture 2
with one credit each. Build 312 showed 3,491 completions and 200 habits.

Lists opened in 155–157 ms empty and 327–329 ms seeded. Checking task one
took 530–532 ms. Saving “Mango” on task two took 527–529 ms. Visited projects
1, 2, 11, 61 and 100, including the last completed task in project 100.
The other projects were checked in storage. Diary retained
“Morning walk” across date changes and reopening. Tested calendar, timestamp,
Undo, launcher search, grid, pin editor, offline Lumi consent dismissal,
Radio retry, Profile, Appearance (495–497 ms), Achievements (202–204 ms),
Reminders, Manage Data, Dew sign-in prompt and direct-install More Apps.
No external destinations or purchases were activated.

## Three repeated process starts on build 312

Force-stop only the timing package. Use `am start -W`, wait seven seconds,
open Habits, wait three seconds, open Statistics, go Back, open Shop, go
Back and repeat the two screens. Times below are milliseconds. Android
TotalTime measures activity launch. The banner appeared on the first display
in all three startup traces. The first launch after the update took 1,149 ms.

| Run | TotalTime | Habits | Statistics | Shop | Statistics again | Shop again |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 756 | 221–223 | 602–604 | 972–974 | 87–89 | 65–67 |
| 2 | 683 | 204–206 | 608–610 | 1,119–1,121 | 96–98 | 65–67 |
| 3 | 679 | 215–217 | 615–617 | 1,000–1,002 | 95–97 | 72–74 |

After each run, all 200 habit names, 87,834 completion keys, the recent
count, all 100 projects and all 10,000 task IDs, titles, status, notes,
deletion flags, project assignments and sort orders matched the expected
edits. Battery temperature was 30 °C. Sampled PSS after Shop was 279,426,
278,510 and 229,386 KiB. These samples cannot establish peak memory.
The largest early Habits frame gaps were 173, 156 and 156 ms.
Check active motion separately from the roughly 1.5 s interval before
later redraws. The paired cold series, 30 warm runs, peak memory check and
uninstrumented confirmation remain open.

Build 313 repeated the audit after visiting Tai Chi. Android launch after
update took 1,285 ms with the banner on the first display. Habits responded
in 230–232 ms. Statistics dispatched in 496 ms and appeared in 618–620 ms.
Shop dispatched in 888 ms and appeared in 956–958 ms. Both showed the
expected totals and the storage audit passed. On build 312, selecting
project 100 took 175–177 ms. Its first vertical fling responded in 46–48 ms
with a maximum observed presentation gap of 17.5 ms over 84 frames.

## Indexed history and Lists edits on build 314

Breeze `c02399577` used Habits `d914aca` and Lists `7891c8a`. The offline
ARMv7 APK SHA-256 was `4b1ce50422dcc691892f15c944c181703496c98d8669931af494e2f47a159b42`.
Recreated the same two synthetic inputs in a fresh guest profile. The first
seeded launch took 726 ms. Discarded the initial installation launch because
Android reported TotalTime of 318,954 ms but WaitTime of 1,326 ms.

After opening Habits, checked the first two rows today. Kept yesterday's
check-in and the original names, so Statistics should show 3,492 for the
last 30 days and Shop should show one credit each for Fixture 1 and Fixture 2.
Both matched. Fixture 1 showed a current streak of three days and best of 11.

| First interaction | Response (ms) | Dispatch (ms) |
| --- | ---: | ---: |
| Empty Habits | 160–162 | 64 |
| Seeded Habits | 240–242 | 127 |
| Check-ins | 78–80, 63–65 | 31, 22 |
| Open Fixture 1 immediately after edits | 391–393 | 202 |
| Statistics after edits | 586–588 | 485 |
| Shop after edits | 139–141 | 73 |
| Lists | 313–315 | 148 |
| Check first task | 450–452 | 346 |
| Save Mango on second task | 438–440 | 351 |

The first attempt at Save landed below the button after the keyboard moved
the form. The editor retained the draft. Only the successful tap is timed.
The initial audit after saving found exactly two new completion keys, one
task checked and one note edited. The earlier detail measurement used a
different row after a fling. Treat those detail times as separate scenarios.

Three more force-stopped launches with the same guest gave the following
response times in ms. Opened Statistics, Shop, Fixture 1 and Shop again,
returning to the overview between taps. The banner appeared on the first
display every time. The UI check and storage audit ran on the physical Moto.

| Run | TotalTime | Habits | Statistics | Shop | Fixture 1 | Repeat Shop |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 816 | 220–223 | 588–590 | 129–131 | 391–393 | 60–62 |
| 2 | 709 | 215–217 | 595–597 | 147–149 | 377–379 | 58–60 |
| 3 | 701 | 212–214 | 579–581 | 151–153 | 380–382 | 59–61 |

Every restart preserved all 200 names, 87,835 completion keys, 100 projects
and 10,000 tasks with the expected edits. Sampled PSS was 284,239, 277,701
and 298,710 KiB at 31 °C battery temperature. Early Habits gaps were 156,
138 and 156 ms. This small series shows no startup improvement. Statistics
remains slow even with fewer day records to inspect. The local differential
check compared 48 ascending and descending runs against full scans over
17,568 rows, including overlapping dates and six edits. History, statistics,
shop activity and wallet totals matched.

After the third restart, returned to Practice and opened Sun Salutation.
The first populated 664 × 790 Yoga pose reached the display in 205–207 ms
and the repeat in 123–125 ms. In the first 1.5 seconds the largest gaps
were 156 and 52 ms, with 17 and 18 intervals above 50 ms. Next pose and
pause responded in 85–87 and 76–78 ms. Practice code was unchanged.

Returning from Yoga, the first vertical Habits swipe had a 381 ms gap and
the following fling had a maximum gap of 17.6 ms. Tapping Fixture 120 after
the fling dispatched in 89 ms and responded in 314–316 ms, versus 946–948 ms
on build 310. Other detail screens had already been opened in this process.
Back restored the same rows. The final storage audit passed after both Yoga
and the fling. These are individual observations, not paired release trials.

## Android text scan on Moto, build 315

Breeze `264e7775c` used the local ARMv7 AOT runner with platform `32b3ced`
([SDK change](https://git.waozi.xyz/ziran/ziran/commit/2a8ea829781d6822ca0c81acbb6f9accad541ebc)).
The offline test APK SHA-256 was
`fd12445289e8ea9b9cbe4eed1330339a9d084e56a1bf5cac6d259fdcd5dcac77`.
Disassembly of its `libziran.so` confirmed the paired `vmov` after `vtst.8`
and `vshrn.i16` at both the prefix and main loop sites.

Use SDK `tests/android/text_mask.c` with NDK 28.2, ARMv7 API 23, C99 and
`-fPIC`. Compare the same test against platform `a35efec` and `32b3ced`.
Each cell averages two runs of three 1,500-scan samples on 64-row masks,
in microseconds per scan. Run old/new/new/old at `-O2` and reverse the order
at `-Oz -mthumb`. All 4,032 isolated pixel cases and 1,285 complete masks
matched the scalar reference on both versions.

| Width | Old O2 | New O2 | Old Oz | New Oz |
| ---: | ---: | ---: | ---: | ---: |
| 47 | 6.80 | 3.69 | 6.29 | 4.29 |
| 48 | 4.25 | 4.22 | 4.72 | 4.97 |
| 49 | 4.72 | 4.66 | 5.07 | 5.24 |
| 95 | 12.10 | 7.48 | 11.31 | 8.00 |
| 96 | 9.40 | 9.01 | 9.04 | 9.37 |
| 103 | 12.84 | 8.53 | 11.90 | 9.02 |
| 191 | 20.45 | 13.50 | 20.38 | 15.11 |
| 192 | 17.42 | 16.65 | 18.06 | 18.23 |

The overlapping NEON block helps most at widths with long remainders.
At 48, 49, 96 and 192 pixels, the size build cost an extra 0.17–0.33 µs.
These isolated scans measure one part of drawing an uncached label.

For this run only Habits was seeded, with 200 habits and 87,833 completions.
After a process restart, Android reported 740 ms Activity TotalTime. Habits
dispatch took 116 ms and the first presentation after swap took 227–229 ms.
The screen showed 0/200 done and the expected history grid. A separate run
reached 777 ms and 228–230 ms before the test tapped Lumi by mistake.

From Habits, switch to Practice, select Sun Salutation and tap Start. Then
restart the process twice and repeat from Practice. Match the populated Yoga
draw to the EGL display timestamp. Count SurfaceFlinger intervals in the
first 1.5 seconds after each tap.

| Activity TotalTime (ms) | First pose (ms) | Frames | Largest gap (ms) | Gaps over 50 ms |
| ---: | ---: | ---: | ---: | ---: |
| 740 | 198–200 | 33 | 138.5 | 17 |
| 756 | 225–227 | 33 | 173.1 | 17 |
| 714 | 244–246 | 35 | 173.2 | 18 |

The test verified the installed APK hash and removed the temporary package.
The profile and entry sequence differ from build 314. Startup and Yoga
still need work, and these trials establish no app-wide speedup.

## Build 316 Android Yoga runner

Both offline ARMv7 AOT debug builds used local module links and timing enabled.
The Moto reported a 17.129 ms refresh period. The battery was at 30 °C before
baseline tests and 32 °C before the updates. Thermal service returned no data.

| Version | Breeze | Practice | APK SHA-256 | ZX SHA-256 |
| --- | --- | --- | --- | --- |
| Baseline | `43e933901` | `8ae6646f` | `9a7c14089ff8807e4d91327dc96094baf634bb9ce90e28b736b725c22c857049` | `5948dc7dc595e146878d4b8a23c722bf81d1c57f5f304f96c51c79544b7fc8be` |
| Updated | `56acc1572` | `c31b81ef` | `1841ed4f453492bbc6b0b547270436b796a3dff4fac1b78d1882da30f11759f3` | `42ddc529edf8a5dc9fd906eef60771edcc5acbd3be6e2ccad58d8331848c3c88` |

Each row starts with a fresh guest, either default settings or `sun_character`
set to 1. Skip the tour, switch to Practice, wait two seconds and tap Start.
Force-stop twice, waiting seven seconds on Practice after each relaunch before
starting Yoga. Rows follow run order. Values are medians of three starts in ms.

The first input-linked scene and the first populated 664 × 790 pose reached
the same display frame in each trial. Use `stages` in `moto-practice-stages.py`
to measure the longest gap from tap through two seconds after the pose swap.
Use `runner_work` in `moto-practice-touch.py` to count trees starting within
400 ms and take each trial's median complete UI frame and `request-layout-28`
duration from 400 to 3000 ms. Layout work occurs inside the frame.

| Version | Guide | First scene and pose | Longest gap | UI frame | Layout request | Trees |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | Default | 252–254 | 156 | 4.83 | 2.01 | 2 |
| Baseline | Second | 210–212 | 121 | 5.09 | 2.14 | 2 |
| Updated | Second | 224–226 | 173 | 6.89 | 2.80 | 1 |
| Updated | Default | 229–231 | 139 | 4.61 | 1.79 | 1 |
| Updated repeat | Second | 206–208 | 139 | 4.49 | 1.75 | 1 |
| Baseline repeat | Second | 203–205 | 138 | 4.72 | 1.98 | 2 |

The extra tree took 29.8–45.8 ms in all nine baseline starts and disappeared
in all nine updated starts. Some of that work followed the first draw.
Default guide latency improved. The second guide took longer in both orders,
with a smaller difference on repeat. No trial reached 100 ms or kept the
transition gap within 50 ms. Both guide captures showed the selected figure,
mat, cue and progress bar. The stationary opening pose limits what these
samples say about motion later in a session.

For process peak RSS, read `VmHWM` after the timed window. One separate
fresh default run went from 296876 to 306260 KiB (+3.2%). The second-guide
repeat went from 299984 to 299400 KiB on first launch and from 239484 to
237116 and 235828 to 236572 KiB on restarts. These readings include startup.
All temporary installs were hash checked and removed. Repeat with alternating
builds, warm starts and profiling off before drawing broader conclusions.

## Build 317 selected guide preparation

The baseline at `97f2449f4` reproduced the build 316 updated ZX hash.
The candidate used Practice `8412ae03` through local links, pinned in Breeze
`796bc345a`. Both were offline ARMv7 AOT debug builds on the same Moto.

| Version | APK SHA-256 | ZX SHA-256 |
| --- | --- | --- |
| Baseline | `154eac1d8eafaf68303f333493a941f6b4579e676b865332515f257f4709efe0` | `42ddc529edf8a5dc9fd906eef60771edcc5acbd3be6e2ccad58d8331848c3c88` |
| Prepared | `06589adb9fa5c2d6c407c1b741e8b30e661263b3687cecce0bced440192ba3b0` | `51bd5e8558d077e08944b73ab353e7f6c6944c96251b539830b2b82d7e8100e3` |

Use `practice_settings` to seed just `sun_character` for each fresh guest.
Skip the tour and use `probe` on the Practice tab, then on Start after the
3.4 s tab probe. Force-stop twice and repeat Start seven seconds after each
relaunch. Run baseline then prepared for guide 1 and prepared then baseline
for guide 0. Repeat with both orders reversed. Exclude the earlier pilot
with a shorter dwell. Check the installed hash and remove each test package.

Use `stages` on each Start. The first linked scene and populated pose shared
a display frame in every measured trial. Measure the gap continuously from
tap through two seconds after the pose swap. Count the interval from scene
submission to the recorded Yoga draw only when the two share a frame.
This interval can include other work. UI frame times are per-run medians
from 400 to 3000 ms. Each row gives medians for six starts in milliseconds.

| Guide | Version | First scene and pose | Initial tree | Submit to draw | Longest gap | UI frame |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Second | Baseline | 207–209 | 60.00 | 49.75 | 138.53 | 5.26 |
| Second | Prepared | 205–207 | 57.93 | 49.20 | 129.84 | 7.24 |
| Default | Baseline | 220–222 | 65.04 | 47.53 | 138.51 | 4.97 |
| Default | Prepared | 220–222 | 64.87 | 55.20 | 147.22 | 4.66 |

On fresh second-guide installs the two pose times went from 192 and 191 ms
to 162 and 154 ms using the lower bounds. Four restarts had medians of
215 and 211 ms. Default guide first starts averaged 179 and 180 ms, with
restart medians of 229 and 225 ms. The second guide's higher steady frame
cost and the default guide's longer transition gaps need further investigation.
The worst default restart took 377–379 ms with a 312 ms gap, versus a 225 ms
worst baseline gap. The tree took 65.52 ms. The renderer took the submitted
frame within 0.23 ms, then the pose draw was logged 182.22 ms after submission.
The trace showed model reuse and no shader link in that interval.

The Moto reported a 17.129 ms period and battery temperatures of 30–33 °C.
Thermal service returned no data. Maximum process peak RSS went from 298024
to 299260 KiB for the second guide and 307156 to 304608 KiB for the default.
Between 250 and 1500 ms after selecting Practice, intervals between card
presentations stayed below 18 ms with preparation and 35 ms at baseline.
The first tab transition itself still showed gaps up to 139 ms. Captures
confirmed both figures on the mat with the breathing cue and controls.
Neither display target passed. Repeat without profiling and with large
profiles and full sessions before making broader performance claims.

## Build 318 Yoga drawing and breathing bar

Breeze `482d667f8` reproduced the build 317 ZX image. The candidate used
Practice `d77903ba` through local links, pinned in Breeze `303c47d3a`.
Both used offline ARMv7 AOT debug packages with timing enabled. Use the
build 317 guest, dwell and restart procedure above. Run the baseline with
both guides, then the candidate with both guides. Reverse the order for
the second pass. Each guide and image gets two fresh starts and four
process restarts. Each trial uses a real Start tap on the reserved Moto.

| Version | APK SHA-256 | ZX SHA-256 |
| --- | --- | --- |
| Baseline | `ccb32c11dd9fd33231c3043fae2197c185d3407e1dec983187f6fd02cb4d1c8a` | `51bd5e8558d077e08944b73ab353e7f6c6944c96251b539830b2b82d7e8100e3` |
| Visible steps | `1ed58178061b552dc6df82b052154be68729d543ffe99ef96a62ab15c71212b0` | `ce57c2856faf0a8fd1c6eff7471ef17bec0604ef7b5e9b521ddcf3bf0e6e7b34` |

Use `pose_render_work` in `moto-practice-stages.py` to match the displayed
swap to its capture and queue pickup. Split the remaining interval at the
start of the enclosing `ZX_PHASE 14` region draw. This measures elapsed
time through the Yoga draw marker, including earlier regions and possible
driver waits. It cannot distinguish individual GLES calls or GPU time.

Six extra starts tested four-sample hardware antialiasing with the new bar.
Against the first baseline pass, default median submission to draw rose
from 44.36 to 94.94 ms and first pose from 218 to 266 ms. One second-guide
restart took 223.56 ms from submission to draw, including 220.80 ms inside
region drawing. Its presentation gap reached 311.63 ms. This localizes a
similar stall under extra rendering load. The exact cause of build 317's
182 ms sample remains unknown. The candidate excludes this experiment.

Medians in milliseconds for six starts per row, except the last column.
The first populated pose shared the input display in all 24 starts. Gap
covers tap through two seconds past swap. Frame is the per-run median UI
frame duration between 400 and 3000 ms. Pickup, preparation and drawing
are independent medians of the three intervals above.

| Guide | Bar | First pose | Pickup | Preparation | Drawing | Frame | Gap | Worst gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default | Baseline | 211–213 | 0.23 | 2.91 | 43.13 | 5.47 | 139 | 208 |
| Default | Visible steps | 221–223 | 0.24 | 3.12 | 57.63 | 3.18 | 165 | 294 |
| Second | Baseline | 224–226 | 0.23 | 3.63 | 54.68 | 7.14 | 156 | 191 |
| Second | Visible steps | 213–215 | 0.23 | 3.15 | 48.08 | 3.78 | 156 | 243 |

The baseline requested layout on all 150 steady frames. Updating only at
rounded bar edges or direction changes reduced this to 58 requests in
149–150 frames. Median presentations stayed near 58 for both guides. The
median layout request itself rose from 2.08 to 2.51 ms for default and
2.89 to 2.95 ms for second. The worst steady presentation interval stayed
near 104 ms for default and rose from 87 to 104 ms for second.

The default guide's slowest candidate restart displayed at 358–360 ms.
Of 166.86 ms between submission and the pose marker, 163.43 ms elapsed
inside region drawing. The second guide's slowest took 330–332 ms with
115.77 of 118.78 ms inside drawing. Both occurred in the reverse pass.
Split region work further before attributing the stalls to a specific
operation. Neither the 100 ms response nor the 50 ms gap target passed.

Maximum process peak RSS went from 308988 to 301928 KiB for default and
302612 to 299056 KiB for second. Refresh period was 17.129 ms and battery
temperature ranged from 30 to 34 °C. Thermal service returned no data.
Captures showed both guides on the mat with the cue, bar and controls.
All temporary installs were removed. These checks cover the opening pose
with fresh guest data. Repeat without profiling and with full lessons and
large profiles before generalizing the results.

## Build 319 direct Android Yoga drawing

The baseline at `ea1e1542f` reproduced the build 318 ZX image. Practice
`fa5ccf4f` draws the full-size Android Sun Salutation guide directly into
the existing 664 × 790 target. This skips the 1328 × 1580 color and depth
buffers and their resolve. The mat, figure and controls keep their size.
Single sampling makes diagonal edges and thin mat stripes less smooth.
Picture-in-picture and other practices retain their previous sampling.
Breeze `7d16cfe6d` pins the tested Practice sources.

| Version | APK SHA-256 | ZX SHA-256 |
| --- | --- | --- |
| Baseline | `85e1fc285589bee27c9d8c820263c758297c2ae6ebc31a65a85a4bc4df53aa4e` | `ce57c2856faf0a8fd1c6eff7471ef17bec0604ef7b5e9b521ddcf3bf0e6e7b34` |
| Direct | `a3ba1a97c7bc10c81bc00e059ff8a0ce0b607db61c87c718f860e6fd4f7b0595` | `4d654a7e050d0de9fd42b132a474d1b3c4b05e1899c359bb020ed289944ef8e0` |

Use the build 318 procedure with the same local SDK links, offline ARMv7
AOT debug configuration and both guide orders. Measure baseline 0, 1,
then direct 1, 0. Reverse build order for the second pass. Six separate
diagnostic starts between the first baseline and direct runs used the
baseline ZX with temporary monotonic timestamps in Three `surface.c`.
Time from the beginning of region drawing to `resize_framebuffers`, then
to entry and exit of `three_renderer_draw_viewport`, then through `resolve`.
These are elapsed times on the renderer thread, including any driver waits.

| Diagnostic median (ms) | Earlier work | Buffer setup | Scene draw | Resolve and depth discard |
| --- | --- | --- | --- | --- |
| Default | 6.11 | 11.79 | 32.36 | 1.08 |
| Second | 5.87 | 22.92 | 25.32 | 1.55 |

The diagnostic samples did not reproduce the previous 163 ms stall. Both
comparison APKs exclude the temporary markers. Each row below uses six
starts and the same timing definitions as build 318.

| Guide | Sampling | First pose | Submit to draw | Entire region draw | Steady UI frame | Gap | Worst gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Default | Baseline | 225–227 | 51.34 | 64.04 | 3.58 | 156 | 173 |
| Default | Direct | 198–200 | 31.94 | 39.34 | 3.72 | 139 | 239 |
| Second | Baseline | 207–209 | 46.39 | 53.91 | 3.21 | 130 | 139 |
| Second | Direct | 182–184 | 24.43 | 29.99 | 3.93 | 113 | 121 |

The first input scene and populated pose shared a display frame in all
30 starts. Median tree times stayed near 65 and 57 ms. Direct drawing
improved both first-pose medians, but the reverse pass had two slow default
restarts at 308–310 and 254–256 ms. The first spent 96.64 ms in region
drawing before the pose marker and 34.39 ms after it. The second spent
41.02 ms before and 60.87 ms after. Keep both sides of the marker in
future traces. The second guide's median maximum gap after the swap rose
from 69 to 78 ms. Neither display target passed.

Steady presentations remained at a median of 58 for each guide. Maximum
process peak RSS rose from 294448 to 300012 KiB for default and 300620 to
303560 KiB for second. Battery temperature was 31–33 °C. The display period
was 17.129 ms. Screen captures showed both guides, mat, breath cue and
controls. All disposable packages were removed. Confirm moving poses and
edge quality across densities, unprofiled starts and full large-profile
lessons separately.

## Build 320 Yoga model preparation and mat bands

Compared the build 319 image (`d85e4618f`, Practice `fa5ccf4f`) with
`7a1dd642c` (Practice `9221c41c`) on the Moto e6 play. Both kept direct
Android drawing. The new version prepares the model on the selected card,
uses three fewer mat meshes and skips repeated session setup between polls
while Yoga eligibility stays unchanged. These measurements cover the changes
together. Build 320 was a disposable ARMv7 AOT debug package `xyz.waozi.inby`
without Internet permission. Profiling toggled input and frame timing together.

| SHA-256 | Baseline | Updated |
| --- | --- | --- |
| ZX in both modes | `4d654a7e050d0de9fd42b132a474d1b3c4b05e1899c359bb020ed289944ef8e0` | `a5945d9e44449917076bb508962f80079de5fbbf2488d49edcc486ccfb477d93` |
| Profiled APK | `d4a02a7b85a5dfced232a71c83111c4be652bce92e7423e3f14f42b30e78ed1b` | `4d8a55f876c88e0b8e93613f2c871c42a0047e1b4a5ffb66df3e51f9d5f819e3` |
| Unprofiled APK | `d247523760fc4f9ff873e26b83f13517f3180d90b8c03183b486775bc66a7a0d` | `43d8bdb78bb1b6995b008377530eb258a9ede6d759b811614e49e1354f44d8c8` |

Each install used a fresh English guest with only the guide selected.
Skip the tour after 9 s, open Practice after 1 s, allow about 3.4 s on the
card and tap Start at (190, 1260). Force-stop and launch twice more, allowing
7 s before each Start. These are rested starts. They exclude the launch wait
and do not measure starting immediately after selecting the card. Profiled
order was baseline default, baseline second, updated second, updated default,
then the reverse. The second pass also traced the Practice tab tap.

All 24 traced starts displayed the populated pose with the first input scene.
The gap spans input through two seconds after the pose swap. Columns show
independent medians in ms across six starts per row except the worst gap.
Before and after split region drawing at the pose marker for the displayed
capture. Submit to marker includes the before interval.

| Guide | Version | First pose | Tree | Submit to marker | Before | After | Region | Gap | Worst gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default | Baseline | 187–189 | 65.01 | 26.84 | 23.73 | 9.57 | 34.21 | 121 | 139 |
| Default | Updated | 167–169 | 40.25 | 27.49 | 24.23 | 9.19 | 35.03 | 104 | 104 |
| Second | Baseline | 182–184 | 57.95 | 23.16 | 19.97 | 13.42 | 34.88 | 113 | 121 |
| Second | Updated | 161–163 | 38.40 | 22.32 | 18.96 | 9.93 | 29.66 | 104 | 104 |

The default gain came primarily from building the UI. Its median region
draw grew by 0.82 ms. Across the four force-stop restarts per row, median
time to the pose fell from 188 to 183 ms for default and 193 to 169 ms
for second (lower bounds). The slowest restarts rose from 197 to 198 ms
and 195 to 200 ms. The largest individual updated region intervals before
and after the marker were 28.28 and 12.96 ms for default and 34.89 and
13.82 ms for second. Neither profiled build repeated the 239 ms gap.

From 400 to 3000 ms after Start the median presentation count stayed at
58. Median UI frame work fell from 3.79 to 2.44 ms for default and 3.75
to 3.51 ms for second. Default steady intervals over 50 ms fell from
198/343 to 187/342, but the worst grew from 87 to 104 ms. Second stayed
at 193/344 and its median per-run maximum rose from 69 to 78 ms. Maximum
process peak RSS changed from 306512 to 302664 KiB for default and from
292464 to 308756 KiB for second.

One Practice tab probe per condition showed slower card display before the
250 ms preparation delay. Lower bounds rose from 185 to 205 ms for default
and 164 to 182 ms for second. Between 250 and 1500 ms, the largest gaps
overlapping the window changed from 17 to 17 ms and 18 to 35 ms. Repeat
card entry and immediate Start to distinguish variability from a regression.

At 664 × 790 the runner drew 29 instead of 32 meshes for default and 23
instead of 26 for second. For the two visible bands in 720 × 1560 captures,
take the maximum red minus blue per column in x=122–309, y=988–1006 and
x=324–523, y=1062–1080. These strips avoid the feet and corners. Adjacent
columns jumped by up to 81 and 79 levels on the narrow stripes. Both wider
bands measured 69 in every sampled column. Check moving edges and other
densities separately.

For 18 unprofiled starts, check that input traces are absent and merge
overlapping SurfaceFlinger latency snapshots. Start with the last presentation
before invoking Android input and sample through about 3.4 seconds after the
tap command returns. This includes command overhead and cannot establish
exact tap-to-pose time. Test baseline default and second, then updated second
and default. Repeat default in reverse order. Largest gaps per start in ms
follow, with the first start and two force-stop restarts grouped per install.

| Guide | Baseline | Updated |
| --- | --- | --- |
| Default | 104, 104, 139 / 121, 121, 139 | 121, 225, 104 / 156, 104, 104 |
| Second | 104, 104, 104 | 104, 104, 104 |

Default median gap fell from 121 to 113 ms, but the worst grew from 139
to 225 ms. The spike occurred on the first restart and did not repeat in
the reverse pass. The unprofiled trace cannot isolate the responsible stage.
Battery temperature was 31–33 °C, reported refresh period 17.129 ms. All
14 disposable installs were removed. Keep the 100 ms response and 50 ms gap
targets open. Repeat cold and warm with more unprofiled restarts and measure
full lessons with large Habits and Lists profiles separately.

## Build 321 Yoga starts with large histories

Compared Breeze `cf23678ee` and Practice `9221c41c` with `dcfdaff81`
and `ff52fc3d` on the physical Moto e6 play. Android prepares a single
unmounted canvas after the selected guide becomes ready. The live runner
consumes it only if the model and dimensions still match. The clock now
reads tempo without building settings objects, and summaries calculate
breath duration once per round. No renderer, assembly or SDK pin changed.

| Build 321 ARMv7 AOT debug | APK SHA-256 |
| --- | --- |
| Baseline profiled | `526c34fc546a2cf5425ca3978728bb731cc35654b3c4dd126a18c296f9a8ff50` |
| Updated profiled | `25b32f2a42a0767b0eaacc9d4752030a6f06c040e16ee9ba088dea0ebad68355` |
| Updated unprofiled | `5c3e80700ee88cad7999b7443a467fe973d12209f591e223e20616e95b6ff207` |

The baseline ZX matched build 320. Both updated packages carried
`c5f49d2eba8399eb3ef59a61cfb09f34e2a4c3231778684d11fb1864c172a478`.
For each fresh offline `xyz.waozi.inby` guest, select the guide, skip
the tour, open Habits and stop the process. Write the 200-habit fixture
(87,833 completions) and 100 Lists projects of 100 tasks each to
`files/ziran/habits/habits-v1.json` and `files/ziran/breeze-lists/local-guest`.
Verify both hashes. Exclude preliminary runs that used a `.json` suffix on
the Lists key or opened the wrong tab. These checks exercise Practice with
stored histories, not a walk through every project or habit.

Launch, wait 12 s, tap Practice at (450, 1410), wait 3 s, select Yoga at
(270, 125) and allow 3.4 s plus capture time. Tap Start at (190, 1260).
Force-stop and relaunch twice with 9 s before each Start. Run baseline then
updated for each guide. Battery was 32 °C at all four profiled installs.
The first input scene displayed the populated pose in all 12 traces.
Use the build 320 definitions. Times in ms are independent medians of three
observations, with the last column showing the maximum continuous gap.

| Guide | Version | First pose | Tree | Submit to marker | Before | After | Steady UI | Worst gap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default | Baseline | 175–177 | 40.93 | 39.82 | 35.74 | 10.37 | 2.05 | 121 |
| Default | Updated | 170–172 | 39.74 | 29.18 | 26.19 | 8.94 | 1.98 | 121 |
| Second | Baseline | 177–179 | 42.94 | 21.56 | 18.83 | 11.81 | 2.28 | 104 |
| Second | Updated | 169–171 | 37.62 | 22.49 | 19.51 | 15.46 | 2.34 | 121 |

The slowest default start rose from 184 to 199 ms and the slowest second
start fell from 195 to 179 ms (lower bounds). Each trace had 58 steady
presentations. Worst steady gaps stayed near 52 ms for default and rose
from 69 to 87 ms for second. Peak process RSS maxima changed from 359296
to 360148 KiB and 321832 to 350656 KiB respectively. The sample cannot
separate thermal or scheduling effects from the code change.

### Full lessons and repeat starts without profiling

Practice `f088d04b` (Breeze pin `a5a685f29`) updates the step, heading and
hint through bindings. The regular and delayed clock tests now request five
structural updates instead of 25, with 29 cues, one completion at 216 s and
176 active seconds. The phone comparison used the unprofiled package above
and a working-tree APK `dc8e8b727b5ce8606d8bf097cdd4208e68ee9bfa2f58c6770e099ac5983845d0`
with ZX `1f66c7710ff8061734e7a3d97ffe8af4a08c4d273a535ae93d5cd2fe74b8c966`.
The latter predates the final banner and Customize commits. Treat this as an
observational comparison, with one full lesson per guide and version.

Repeat the same three starts per guide with both timing flags off. Merge
SurfaceFlinger latency snapshots from the last presentation before shell
input through about 3.4 s after it returns. The gaps include input overhead.
They do not measure tap-to-pose latency. Continue the final restart for 219 s
at normal speed, polling every 850 ms. All four runs retained overlapping
histories. Time zero below is the first presentation monitored after the
startup capture, about 4.5 s into the lesson. Use 22–194 s to sample movement
inside both rounds, excluding intro and closing. All times below are ms.

| Guide | Labels | Three startup maxima | Movement intervals | Median | p95 | Max | >50 | >100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default | Original | 104, 87, 104 | 9823 | 17.32 | 17.37 | 155.92 | 17 | 4 |
| Default | Bound | 121, 104, 104 | 9815 | 17.32 | 17.37 | 190.64 | 15 | 4 |
| Second | Original | 104, 121, 104 | 9814 | 17.32 | 17.38 | 155.94 | 17 | 4 |
| Second | Bound | 104, 139, 104 | 9816 | 17.32 | 17.44 | 155.90 | 17 | 4 |

Over 0–210 s including stationary breath cues, counts above 50 ms changed
from 396 to 390 and 373 to 436 respectively. Presentation intervals reached
2.84–2.91 s after the static results appeared. These intervals alone cannot
establish input stalls. The worst default movement gap started at 160.68 s.
Fewer tree updates did not eliminate the long gaps. The earlier 225 ms
restart did not recur in this sample and remains unresolved.

Compare step and heading (y 53–239) and instruction (y 1110–1169) at 32,
67, 127, 155 and 199 s on the 720 × 1560 display. Nine of ten pairs matched
pixel for pixel. The second guide at 67 s showed the end of Step 5 versus
the start of Step 6, with matching instructions for each phase. Both result
pairs matched at 218 s (y 53–1329), showing two rounds and 2m56s. This
checks the displayed result only. Persistence and audible playback remain open.

### Camera correction on the same Moto

The low poses showed a hard cut at x=28, the left canvas boundary. Practice
`13bfd2bc`, pinned by Breeze `d626abb30`, expands the authored camera window
only where the projected mat or shadow exceeds it. This makes the guide
smaller in floor poses. The C test failed on a corner before the change and
passed afterward at width/height ratios 0.69, 0.84, 1 and 1.8 across both
turns. The plank and return lunge checks passed for both rigs, both sides
and breaths from 3 to 12 seconds.

The final unprofiled debug APK was
`c83a43393dccacf789374616bd60aa5a2d40f6ba78ef88c5755800d2d405efcc`
with ZX `cb75e88d43e299f17c6cd08b08de58949191926e3774c3b801cfbcc84dc366f7`.
Repeat the same large profile setup for one start per guide. Capture at
40, 61 and 71 s after the startup sample. Compare exact #2b5c5d pixels
between y=310 and 1099 with the canvas limits x=28 and 691.
All six samples stayed inside. At 40 s the bounds were 71–614 and 70–616.
At 61 and 71 s both guides spanned 77–643. The full shadow and both bands
were visible in the inspected Plank and Step 6 frames. Single-sample edges
still show stair steps. Check other densities separately. Battery temperature
was 33 °C for both starts. Maximum startup gaps were 139 and 104 ms. These
two spot checks provide no new first-pose timing or full-lesson comparison.
All disposable packages were removed. Keep the 100 ms response and 50 ms
transition targets open, including immediate starts and repeated restarts.

## Build 322 Yoga joint rotations on ARMv7

Breeze `17703883e` pins Practice `699b9a97`. The Android ARMv7 solver
interleaves four double-precision VFP accumulators for each local joint
rotation. Both guides reuse the static hand and leg bind frames. See
[Practice solver measurements](https://git.waozi.xyz/waozi/practice/src/commit/699b9a97ffb3edf95444ff32e5861b036ddf1b6d/benchmarks/salutation-solver.md).
The full change saved 1.61 and 1.28 µs per VRM solve on Moto. The assembly
alone saved 0.23 and 0.14 µs against the cached C version. All 24,960 test
poses matched the prior implementation byte for byte.

The unprofiled ARMv7 AOT debug APK was
`dff7df133d70ef93d8304e519f8635e093b790266ad27d94aeb06d2f0f458d0b`
with ZX `ed867ea448d5460cb5bd52bf19df73075bae8103804815885bdb53aaeed64429`.
Disassembly of libziran.so contained 44 instances of the full 16-instruction
sequence. Use the build 321 fresh offline guest, 200 habits, 87,833 check-ins
and 10,000 tasks, with three unprofiled starts per guide. Continue from the
second restart, merging overlapping SurfaceFlinger snapshots every 850 ms.
Sample 22–74 s from monitoring start with no screenshots during movement.
These are presentation gaps, including input overhead for the startup
window. They do not measure time to first pose. The shorter movement window
excludes the earlier 191 ms event at 160.68 s.

| Guide | Startup maxima (ms) | Movement intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Default | 104, 121, 139 | 2972 | 17.32 | 17.38 | 173.19 | 6 |
| Second | 104, 104, 104 | 2974 | 17.32 | 17.38 | 121.27 | 6 |

The longest gaps began at 62.66 and 65.53 s. The next frame was ready
15.37 and 17.58 ms before presentation respectively. Most of each gap
preceded readiness. The snapshots cannot isolate the cause within that
interval. Both guides reached Step 7 with the Cobra cue, instruction and
mat visible. Initial battery temperatures were 29 and 30 °C. Both test
packages were removed. The 50 ms target remains open. Recheck complete
lessons and profile work before the ready fence near these spikes.

## Build 323 Yoga playback allocations

Breeze `1cc416097` pins Practice `36d1afcd`. Live Sun Salutation frames
reuse the 26 joint arrays through a session-specific native closure.
The introductory Mountain, character previews and other runners continue
to use independent snapshots. The placement and camera still refresh.

The [native test](https://git.waozi.xyz/waozi/practice/src/commit/36d1afcdfe344a22112079ae1d816ae3f34e8e47/tests/salutation-stream.c)
compared 480 samples with the snapshot path, changing guides, sides, steps
and viewport width, with a collection every 20 samples. A separate stream
held its original pose. In the allocation pass with collection paused,
the Linux portable runtime averaged 46.26 objects and 6,922 bytes per call
for snapshots versus 6.38 objects and 1,063 bytes for live playback. This
measures the native binding only, excluding stream construction, rendering
and the rest of the app. It does not identify a phone garbage collection.

Unprofiled ARMv7 AOT debug APK
`692ee54fb407669957e8a96f0c515f38182d6e9bb177a5c28c907b2a0565bff6`
contained ZX `a2e95437ee643235256167f4507fe04549d8319c62de9bb88b120f1941126e07`.
Use the build 322 offline guest with 200 habits, 87,833 check-ins and 10,000
tasks on disk. Repeat its three starts per guide and continue the second
restart to results. Merge overlapping SurfaceFlinger samples every 850 ms.
Use 22–74 s for comparison with build 322 and 22–194 s for the longer
movement window from build 321. Read process memory and take screenshots
at 76, 170 and 218 s after the startup capture. The two checks inside
the lesson can perturb the longer sample. Startup maxima include shell
input overhead and do not measure first-pose latency.

| Guide | Startup maxima (ms) | Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 104, 104, 104 | 22–74 | 2976 | 17.32 | 17.38 | 155.82 | 2 | 1 |
| Second | 104, 87, 104 | 22–74 | 2972 | 17.32 | 17.38 | 138.64 | 4 | 1 |
| Default | Same run | 22–194 | 9837 | 17.32 | 17.37 | 155.82 | 15 | 3 |
| Second | Same run | 22–194 | 9828 | 17.32 | 17.38 | 155.97 | 17 | 3 |

The short sample had two and four gaps over 50 ms versus six each on build
322. The second guide's short maximum rose from 121 to 139 ms. The longer
samples had the same 15 and 17 gaps over 50 ms as the bound labels in build
321, with three over 100 ms per guide instead of four. These are single
runs with different capture schedules and intervening code changes.

Default gaps over 100 ms began at 65.38, 115.27 and 172.84 s. Second-guide
gaps began at 66.21, 114.84 and 172.50 s. The middle pair coincided with
the round change. The last pair followed the 170 s check. Repeat without
mid-lesson captures and trace work before frame readiness at those times.
The earlier 191 ms gap did not recur at 159–162 s (maxima 34.70 and
17.55 ms). Neither the restart nor movement target is established.

Initial battery temperatures were 29 and 30 °C. Peak resident memory at
results was 376708 and 370348 KiB. Both results showed two rounds and
2m56s with identical pixels in rows 53–1329. Both disposable packages
were removed. Persistence and audio were outside this measurement.

## Build 324 Yoga frame reuse

Breeze `6f1331119` pins Practice `555a2c51`. The live reader now keeps its
placement and view inside the same session as the joints. The portable
Linux `tests/salutation-stream.c` test compared 480 samples against fresh
snapshots, including two guides, both sides, changing widths and collections
every 20 samples. The separate held stream stayed unchanged. A second
480-call pass after setup allocated zero ZX objects and zero bytes in the
native reader, down from 1,063 bytes per call in build 323. This excludes
the renderer, session setup and other app allocations.

The offline ARMv7 AOT debug APK had SHA-256
`27c8ef250e4921eeff382d98ed70da4a87de230fb4bce7d6479714b284b1b94f`
and embedded `assets/app.zx` had SHA-256
`29b136e6d71fee8381f98fd89f3db13857787ca1cabe00c4a1084755d28728e2`.
Repeat the build 323 Moto e6 play fixture with 200 habits, 87,833 check-ins
and 100 lists of 100 tasks on disk. Use a new offline guest per guide.
Capture the opening pose on the first start only. On the third start,
merge overlapping SurfaceFlinger snapshots at 850 ms intervals without
mid-lesson screenshots or memory probes. Use the last presentation in the
startup sample as time zero. Startup gaps include shell input overhead.

| Guide | Startup maxima (ms) | Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 104, 104, 121 | 22–74 | 2977 | 17.32 | 17.37 | 86.62 | 2 | 0 |
| Default | Same run | 22–194 | 9815 | 17.32 | 17.37 | 173.16 | 16 | 3 |
| Second | 121, 156, 104 | 22–74 | 2979 | 17.32 | 17.38 | 52.02 | 2 | 0 |
| Second | Same run | 22–194 | 9831 | 17.32 | 17.38 | 155.92 | 15 | 2 |

Both guides displayed their selected opening figure and finished with two
rounds and 2m 56s active. For each gap above 100 ms the rows below show
elapsed time to the next frame's ready fence and to presentation, both
relative to the preceding presentation.

| Guide | Start (s) | Ready (ms) | Presented (ms) |
| --- | ---: | ---: | ---: |
| Default | 74.77 | 138.16 | 155.87 |
| Default | 127.00 | 124.58 | 173.16 |
| Default | 186.26 | 88.58 | 104.01 |
| Second | 82.65 | 146.22 | 155.92 |
| Second | 145.65 | 92.26 | 103.90 |

The short window misses every long pause. Over the full movement window,
gaps over 100 ms changed from six to five across both guides, while the
worst increased from 156 to 173 ms. The largest startup gap rose from 104
to 156 ms. One run per guide cannot establish a speedup or isolate a cause.
Most of each pause elapsed before readiness. Align runtime collection,
scene work and GPU timings with these fences on a profiled run. The 100 ms
first-pose and 50 ms transition checks remain open.

## Build 325 profiled Yoga on Moto

On the default guide with the build 324 large guest fixture, the input
probe bounded first pose presentation at 167–169, 155–157 and 170–172 ms
from the tap. Dispatch took 58–61 ms including 41–44 ms for the longest
tree build. Submit to pose draw took 20–39 ms. Peak process RSS ranged
from 317,328 to 355,448 KiB. These instrumented times include tracing.

Aligning the third start's monotonic ZX work spans with SurfaceFlinger
showed a 109.59 ms collection overlapping a 155.87 ms gap at 16.04 s and
a 153.97 ms collection overlapping a 155.84 ms gap at 79.75 s. The latter
frame was ready 143.28 ms after the previous presentation. The 103.88 ms
gap at 142.50 s overlapped a 107.37 ms callbacks span without a separately
logged collection. Callback 3 took 58–72 ms around the first four spoken
cues at eight-second intervals. The trace does not separate decoding from
other work inside that callback. Times are relative to the last startup
sample as in build 324, about 4.2 s after the first cue.

## Build 327 ARMv7 guide and playback checks

Breeze `23718856a` uses Practice `17de9da1`. The ARMv7 AOT offline debug
APK SHA-256 was `ad3a42bbaadaa6c7262003e91fb0ee399e42f7bf0cc142bdc1f833d44ded3219`
and `assets/app.zx` SHA-256 was
`0a39c4b2f0283abdc465616f21dbfd7ac18b7a2da5e07a69b66c3017d1064814`.
The Android build used local links. Both the locked and linked app checks
passed. Repeat the uninstrumented build 324 protocol with 200 habits,
87,833 check-ins and 100 projects of 100 unchecked tasks each in Lists v1.
Each fresh offline guest was seeded with the app stopped and both files
verified by hash. Startup maxima include shell input overhead. The movement
window starts after the intro, so it excludes the first voice callbacks.

| Guide | Startup maxima (ms) | Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 121, 121, 104 | 22–74 | 2979 | 17.32 | 17.37 | 52.01 | 4 | 0 |
| Default | Same run | 22–194 | 9829 | 17.32 | 17.37 | 138.53 | 16 | 2 |
| Second | 121, 104, 121 | 22–74 | 2977 | 17.32 | 17.39 | 51.99 | 5 | 0 |
| Second | Same run | 22–194 | 9822 | 17.32 | 17.37 | 155.82 | 20 | 3 |

| Guide | Start (s) | Ready (ms) | Presented (ms) |
| --- | ---: | ---: | ---: |
| Default | 86.99 | 131.33 | 138.53 |
| Default | 144.02 | 104.32 | 121.21 |
| Second | 74.40 | 127.11 | 138.73 |
| Second | 133.65 | 139.32 | 155.82 |
| Second | 190.23 | 111.42 | 121.25 |

The first 22 seconds after the startup sample included gaps up to 173 ms
and 191 ms respectively. The guide stands still during the intro and
presentation spacing alone cannot identify a missed animation deadline.
Both opening captures showed the selected guide and mat. Both results
showed two rounds and 2m 56s. The test package was removed after each run.

Across the two movement windows, intervals above 100 ms remained at five
versus build 324. Intervals above 50 ms rose from 31 to 36. The longest
movement gap fell from 173 to 156 ms. One run per guide cannot establish
an overall improvement. The [solver measurements](https://git.waozi.xyz/waozi/practice/src/commit/17de9da1a5b867540e9aa47ce30323ff80362b48/benchmarks/salutation-solver.md)
cover only the CPU pose math. The 100 ms first-pose and 50 ms transition
targets remain open.

### Build 327 Habits, Lists and restarts

Use `moto-habits.py` without input tracing on the same offline Moto APK
and a fresh 200-habit guest. Battery temperature before the run was 32 °C.
After the gestures the independent reader verified 200 habits and 87,833
unique completed days. Process peak RSS was 364,060 KiB.

Add the same Lists v1 guest fixture from the guide runs. Force-stop the
process, start the launcher with `am start -W`, wait ten seconds, tap
Habits and wait six seconds. Toggle the first day at (362, 303) on the
first two launches, then inspect the saved state again on a third launch.

| Launch | Android TotalTime (ms) | WaitTime (ms) | Peak RSS (KiB) | Saved completions |
| --- | ---: | ---: | ---: | ---: |
| Check | 764 | 792 | 368,020 | 87,834 |
| Uncheck | 701 | 742 | 352,184 | 87,833 |
| Reopen | 700 | 728 | 352,416 | 87,833 |

Only `made000` on 20261231 was added. The first cell had 2,083 blue
pixels after checking and zero after clearing. After the second and third
launches the complete set of habit and date pairs matched the input.
Each storage audit found Lists v2 with 100 projects and 10,000 distinct
task IDs. Android launch timing ends before a user can verify the seeded
content. It measures a process restart with a warm filesystem cache.

### Build 328 Habits swipe attribution

Two ordinary build 327 passes had one 364–381 ms presentation interval
per 200 ms swipe. Fast 90 ms flings had maxima of 17.48–17.55 ms. The
fixed header stayed put when dragged and the return fling moved the list.
In the second pass both long gaps were followed by 15 more intervals.

Repeat with input and frame timing enabled on build 328, APK SHA-256
`69925a048adeb4745ea65971d046b5b69d6569e2a2b1b6ea9bfe6c00dad27ee6`.
The embedded ZX image matched 327. Join the package's `ZX_SCROLL` and
`ZX_DAMAGE` events to successful `ZX_FRAME` timestamps and compare with
new SurfaceFlinger presentations over each gesture and the next 1.5 s.

| Swipe | Gap (ms) | First swap in gap (ms) | Redrawn rectangle (x, y, w, h) | Following intervals |
| --- | ---: | ---: | --- | ---: |
| Up | 381.15 | 367.07 | 661, 1079, 10, 56 | 15 |
| Down | 381.06 | 366.02 | 661, 1171, 10, 56 | 15 |

In both directions the last scroll sample before the gap had ended its
glide. The next six samples showed fading with no glide. Only the bar
strip was damaged on the last swap inside either gap. This matches the
400 ms hold and 250 ms fade in `src/zx/ui/pan.c`. Count these as idle
time before fading. All other intervals in the traced swipes were under
30 ms and the flings peaked at 17.51 and 17.52 ms. This test does not
measure touch latency before the first presentation.

### Build 328 first pose with both large fixtures

Use the build 327 lesson fixture and `moto-practice-touch.py` input probe
with `moto-practice-stages.py`. Each row is a fresh process. Bounds are
for tap to first presented pose. Dispatch includes the tree work. Peak RSS
is the process high-water mark at the probe, in KiB. Other units are ms.

| Guide | Start | Dispatch | Longest tree | Submit to draw | First pose | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 1 | 58.17 | 41.13 | 21.88 | 153.60–155.61 | 363916 |
| Default | 2 | 58.21 | 41.53 | 29.79 | 146.05–148.06 | 316788 |
| Default | 3 | 56.73 | 40.20 | 51.99 | 182.02–184.03 | 315516 |
| Second | 1 | 65.12 | 45.68 | 17.23 | 167.49–169.50 | 367460 |
| Second | 2 | 58.51 | 40.99 | 40.15 | 183.01–185.02 | 316084 |
| Second | 3 | 55.85 | 37.99 | 24.33 | 176.24–178.25 | 318032 |

All six first poses missed 100 ms. The timing packages were uninstalled.

## Builds 330 and 331 on Moto with background narration decoding

Both traced ARMv7 AOT builds used local sources at Breeze `472b12074`,
Practice `ebe21b64`, compiler `351abeb2` and the build 327 large offline
fixture. Build 329 failed to start because a TypeScript import resolved to
`utf8.d.ts` instead of its C implementation. The compiler fix is covered
by `test_typescript_c_imports.py`. Builds 330 and 331 opened normally.
Both contained the same `assets/app.zx` with SHA-256
`ccac4ac9d08ec541f17c8d951bb016874263e6923ec7c829a0017871c4a13e2d`.

- Build 330 used audio `6d8e6585` with compact byte uploads. Battery
  temperature was 29 °C. APK SHA-256 was
  `d7146b8f09b2740b8f34f3466202130137c8f6eef95ca2e668a0e6fe0cb607e7`.
- Build 331 used audio `12316a76` with background decoding and sampled
  allocation counters around callbacks and bindings. Battery temperature
  was 30 °C. APK SHA-256 was
  `13db3776268c348effd611e0b89705cd77bb4f4fc82be972fead1d3ec395a7c9`.

The default guide was started twice per build in fresh processes. The
first scene matched the first pose on every start. Measurements use the
build 328 input probe. Dispatch includes the tree work. Times are in ms.

| Build | Start | Dispatch | Longest tree | Submit to draw | First pose | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 330 | 1 | 57.31 | 43.12 | 20.74 | 163.12–165.12 | 351368 |
| 330 | 2 | 58.52 | 41.23 | 38.27 | 182.67–184.68 | 315444 |
| 331 | 1 | 60.15 | 42.23 | 19.72 | 197.45–199.46 | 358304 |
| 331 | 2 | 60.12 | 42.52 | 54.97 | 223.26–225.27 | 324744 |

For the second start, collect overlapping SurfaceFlinger histories every
850 ms. Measure consecutive presented frames wholly inside each window.
Zero is the last presentation in the startup sample, 4.30 and 4.35 s
after dispatch respectively. Match `ZX_UI_WORK` spans by monotonic time.

| Build | Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 330 | 22–111 | 5089 | 17.32 | 17.37 | 121.28 | 7 | 1 |
| 331 | 22–111 | 5103 | 17.32 | 17.37 | 155.89 | 4 | 1 |
| 331 | 22–194 | 9839 | 17.32 | 17.37 | 155.89 | 12 | 2 |

In 330, callback 3 took 45.64 and 45.33 ms at 3.79 and 11.79 s.
Its 120.95 ms span at 89.72 s overlapped the 121.28 ms display gap.
In 331, the two longest calls during startup took 28.18 and 22.68 ms.
From the end of startup through the movement window, the longest logged
callback 3 took 5.85 ms. The 155.89 and 121.35 ms gaps overlapped
collections of 141.07 and 103.48 ms at 80.60 and 148.11 s. An earlier
125.44 ms collection at 18.60 s fell outside the movement window.

Build 331 reached Results with two rounds and 2m 56s active. Both test
packages were removed. The traces show shorter recurring callbacks, with
no demonstrated improvement in worst gap or first pose. The extra probes
and single playback per build limit comparisons. Neither build includes
Breeze guest reuse `d46f2f533` or Practice scene reuse `2fd45b66`.

## Build 332 on Moto with guest and scene reuse

Breeze `3269a7b70` includes guest reuse `d46f2f533` and pins Practice
`2fd45b66`. The traced ARMv7 AOT development build linked audio
`12316a76` locally. The distribution lock still selects audio `09b4f211`.
APK SHA-256 was `a2e6262279dd3229f6c831917e3e4901b8dd8d75edee37ff7b19c3615efcab2e`
and `assets/app.zx` SHA-256 was
`5fda98bcda261b2c867066408109821b11150b80b9ffd7d511575598af78a6f7`.
The build used the standard input and frame probes without the extra
allocation counters. The reported refresh period was 17.129 ms. Battery
temperatures were 29 and 31 °C for the default and second guides.

Use the build 331 fixture and capture method. Start each stopped process
with `am start -W` using MAIN and LAUNCHER. Android TotalTime measures
activity startup. First pose measures the Start tap to the first presented
pose, which was also the first linked scene in each case. All times are ms.

| Guide | Start | TotalTime | Dispatch CPU | Longest tree | Submit to draw | First pose | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 1 | 748 | 61.98 | 43.83 | 22.28 | 165.55–167.56 | 365392 |
| Default | 2 | 760 | 57.34 | 39.57 | 25.89 | 168.37–170.38 | 317080 |
| Second | 1 | 756 | 57.55 | 39.58 | 18.87 | 155.43–157.44 | 379664 |
| Second | 2 | 730 | 56.44 | 51.42 | 22.55 | 224.91–226.92 | 319012 |

| Guide | Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 22–194 | 9839 | 17.32 | 17.37 | 155.89 | 11 | 2 |
| Second | 22–194 | 9842 | 17.32 | 17.38 | 155.75 | 9 | 2 |

The 103.91 and 121.21 ms gaps at 34.55 and 36.70 s overlapped collections
of 94.18 and 131.02 ms. The 155.89 and 155.75 ms gaps at 142.31 and
144.40 s overlapped callback spans of 150.77 and 145.53 ms with no separate
collection marker. The similar interval between pauses does not identify
the second cause. After startup, callback 3 stayed under 5.4 ms on both
runs. All four starts missed the 100 ms target and each movement window
missed the 50 ms target.

Both Results pages showed two rounds and 2m 56s active. Their content
matched pixel for pixel. Both guest audits found 200 habits, 87,833 day
records and Lists v2 with 100 projects and 10,000 distinct tasks. The
first audit used a separate read after the movement window because the
original test helper expected v1 task nesting. The second used the updated
v2 reader. Both disposable installations were removed.

## Build 333 on Moto with 10,000 tasks

Breeze `2602a2dd9` used Lists `c25f30e9`, Practice `2fd45b66` and Habits
`d914acab` with local audio `12316a76`. The disposable offline ARMv7 AOT APK
had SHA-256 `5fefcd28dd9557bcaadf14448a278c0d6fcf9f08346b5b6c26cc9da14e2e2e4e`.
The embedded ZX image had SHA-256
`e37b9fd9c2c7bc5ef848235110f18561ae0c29896967c4760567577783981132`.
Refresh period was 17.129 ms. Battery temperature rose from 31 to 32 °C
during setup. Android reported 789 ms for the seeded activity start and
745 ms after force-stop.

Use the build 332 fixture with 100 projects of 100 initially unchecked
tasks, starting at Project 0. Tap the first pending row three times at
(66, 592), allowing each edit to settle. Check the guest file, force-stop,
reopen and check again. Each read found just `t0-0`, `t0-1` and `t0-2`
completed and 10,000 distinct tasks in Lists v2. The reopened project
showed 3/100 with Task 3 first. All 200 habits and 87,833 day records
remained present. Build 310 started with different task content and order.

Times in ms use `moto-practice-touch.py` and the first SurfaceFlinger
presentation after the linked swap. An older buffer can still be queued.
These intervals measure the first response. The content checks used
separate settled captures.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Apps from Practice | 49.84 | 174.74–176.75 |
| Lists | 106.29 | 275.20–277.21 |
| Task 0 | 209.27 | 316.52–318.53 |
| Task 1 | 195.99 | 273.22–275.23 |
| Task 2 | 349.19 | 430.97–432.99 |
| Apps after restart | 49.35 | 177.24–179.25 |
| Lists after restart | 128.47 | 333.85–335.85 |
| More Apps | 60.49 | 352.35–354.36 |
| Habits | 129.17 | 279.63–281.63 |
| Statistics | 461.75 | 590.05–592.06 |
| Inactive habits | 28.88 | 86.53–88.54 |
| Shop | 65.36 | 136.48–138.49 |
| Fixture 1 | 281.19 | 489.19–491.19 |
| Practice | 35.48 | 129.85–131.85 |
| Workout | 110.10 | 286.59–288.60 |
| Next workout | 107.87 | 195.51–197.52 |
| Start 3-Minute Workout | 83.04 | 227.01–229.02 |

More Apps showed Shovey and Werkzeug. No external links were activated.
The Statistics overview showed 3,490 completions in 30 days across 200
habits. Inactive habits and Shop were empty. Fixture 1 showed a current
streak of two days and a best streak of eleven.

The three-minute workout ran from Step jacks (exercise 1 of 6) to Results
without advancing, pausing or ending early. Results showed 3m 00s. During
and after the workout, the guest audit still found exactly the original
three task changes with the same project, task, habit and day counts.
The temporary package was removed.

## Build 334 on Moto with shared calendar calculations

Breeze `53c296b2b` advanced Habits to `1182429d` with the other build 333
module selections unchanged. The ARMv7 AOT APK SHA-256 was
`f8b12c9b844c71a9a0fb7a8da2db7fcda0b245158d1f31d7f48d899852f2cda9`.
The ZX image SHA-256 was
`d94c3ea42dd055cb8d999ecf56187bb0402aef6a5fd81e2c0f4f50dd9b66dac7`.
The refresh period was 17.129 ms and the battery was at 31 °C before and
after setup. Android reported 734 ms to start the seeded activity.

Use the build 333 fixture and input probe. From the Yoga card, open Habits,
Statistics, Back, Fixture 1, Back, Practice and Workout. Start the default
seven-minute program. Times in ms follow the first-response convention above.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Habits | 109.16 | 209.51–211.52 |
| Statistics | 294.49 | 401.28–403.29 |
| Fixture 1 | 185.65 | 416.92–418.93 |
| Practice | 35.95 | 113.75–115.76 |
| Workout | 71.37 | 194.13–196.16 |
| Start 7-Minute Workout | 81.29 | 200.41–202.42 |

The Habits and Statistics captures matched build 333 pixel for pixel across
the application area (y = 53 through 1473). Statistics still showed 3,490
completions across 200 habits. The preceding navigation differed from build
333, which visited Lists and More Apps first. The two measurements are single
observations. All six actions still missed the 100 ms response target.

The workout ran from Jumping jacks (exercise 1 of 12) through Results
without any inputs after Start. Results reported 7m 00s. The same process
retained the full guest fixture, including 10,000 distinct task IDs. Peak
RSS was 419,292 KiB including setup. The disposable package was removed.

Read the layer's SurfaceFlinger timestamps every 850 ms after the Start
probe and initial capture. Consecutive samples overlapped throughout.
Times below are relative to the midpoint of the Start event bounds.

| Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10–420 | 23138 | 17.32 | 17.40 | 138.54 | 52 | 9 |
| Entire capture, 4.31–431.91 | 24118 | 17.32 | 17.40 | 311.73 | 54 | 11 |

The nine long intervals began at 12.15, 63.36, 115.37, 162.38, 207.94,
245.97, 297.51, 350.94 and 404.15 s. The final two began at 431.41
and 431.72 s near the Results transition. This run did not capture callback
or collection spans, so the causes are unresolved.

## Build 334 on Moto with Meditation and Breathing Patterns

Use the same APK and a fresh guest with the build 333 fixture. The battery
was at 32 °C. Android reported 745 ms for the seeded activity. From Yoga,
select the Meditation tab, then move one card right. Under Customize, tap
−5 three times to reach one minute. Turn off both the add-time buttons and
overtime. Press Back, Start and wait for Results. The timer ended at 1m 00s.
Tap Done, advance to Breathing Patterns, select three minutes, turn on the
Box timer and switch to Coherent. Its own timer was still off. Reopen
Customize, turn it on, go Back and press Start. Both sessions ran to the end
without input. Times below are single observations in ms.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Meditation tab | 34.27 | 96.05–98.06 |
| Meditation card | 119.54 | 206.05–208.06 |
| Customize Meditation | 97.73 | 247.85–249.86 |
| Start Meditation | 86.66 | 197.71–199.72 |
| Done after Meditation | 152.34 | 301.67–303.68 |
| Breathing Patterns card | 71.58 | 148.83–150.84 |
| Customize Breathing Patterns | 64.99 | 289.06–291.07 |
| Select three minutes | 38.77 | 111.61–113.62 |
| Select Coherent | 20.64 | 72.76–74.77 |
| Show Coherent timer | 19.09 | 73.30–75.31 |
| Start Breathing Patterns | 77.76 | 211.06–213.08 |
| Done after Breathing Patterns | 137.34 | 324.40–326.41 |

The card still advertised five minutes. The runner showed 2m 52s during
the first cycle. Results reported 3m 00s and 18 cycles but displayed
`5-0-5-` for Coherent. The missing final zero came from trimming characters
from the saved ratio, which also turned a ten-second hold into one second
in the label. The clock used the full phase lengths.

Poll SurfaceFlinger every 850 ms following the initial probe. All windows
overlapped. From 10 to 175 s after the midpoint of the Start event bounds,
9,491 consecutive presentation intervals had median 17.32 ms, p95 17.37 ms
and maximum 34.72 ms. None exceeded 50 ms. Peak RSS reached 407,080 KiB.
After Done the guest retained 200 habits, 87,833 completions, 100 projects
and 10,000 distinct tasks in Lists v2. The disposable package was removed.

## Build 335 on Moto with the saved breathing pattern

Breeze `1dbd48b6f` pins Practice `4ea85bc3`. Using the build 334 development
links and timing flags, APK SHA-256 was
`05104251bcf696770ce4e1a6b4e7225c401ca8bddce584c3e1ca209c90c9ed56` and
`assets/app.zx` SHA-256 was
`ab22b96743847dbed8579f0a4f4effedc08324024424a570db39cf8bbb815628`.
The battery was at 32 °C. Android reported 990 ms after seeding, then
849 ms on the force-stopped restart. Use the same fixture as build 334,
but go straight to Breathing Patterns without running Meditation first.

The initial card showed “Box · 5 min”. Set three minutes, select Coherent,
enable its timer and press Back. The card changed to “Coherent · 3 min”.
Start took 111.60 ms of dispatch CPU and 217.92–219.92 ms to first response.
After an uninterrupted run, Results showed “Coherent · 5-0-5-0”, 18 cycles
and 3m 00s. The card still showed “Coherent · 3 min” after Done and again
when reopening Practice after the restart. The large guest audit passed
with 10,000 distinct tasks and 87,833 completions. The package was removed.

All SurfaceFlinger samples overlapped. In the same 10–175 s window, 9,488
intervals had median 17.32 ms and p95 17.37 ms. One exceeded 50 ms, a
121.25 ms gap at 74.72 s. Peak RSS was 403,104 KiB. The differing setup
and one run per build do not establish a cause for the gap.

## Build 336 on Moto with reusable workout poses

Breeze `dfa02469e` selected Practice `d5cb7f6a`. Use the same local SDK
links, large guest fixture, route and timing method as build 334. The ARMv7
AOT APK SHA-256 was
`9abf6e1652ae98d36bfd7e906680531e16b7b0093cfee683edaf4d6cdb917242`.
The ZX image SHA-256 was
`22acefcc02a6960caf43a6cd3c1b2303d147a2c8e11a491694f7d2e5533fa409`.
The refresh period was 17.129 ms and the battery was at 32 °C. Android
reported 812 ms to start the seeded activity. Times below are in ms.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Habits | 112.46 | 206.38–208.38 |
| Statistics | 299.80 | 433.79–435.80 |
| Fixture 1 | 176.31 | 356.66–358.67 |
| Practice | 31.34 | 94.46–96.47 |
| Workout | 71.43 | 156.13–158.15 |
| Start 7-Minute Workout | 98.64 | 272.63–274.64 |

Habits and Statistics matched build 333 pixel for pixel in the app area.
Statistics showed 3,490 completions in the last 30 days. Start dispatch
ran from 41.73 to 163.42 ms after the event midpoint, including a 77.45 ms
tree build and 10.33 ms layout. Capture took 21.02 ms. Submission finished
at 184.99 ms and the first swap returned at 242.41 ms.

In addition to overlapping SurfaceFlinger samples, read `ZX_UI_WORK` from
logcat for this process throughout playback. There were no input events
after Start. Results showed 7m 00s. All 200 habits, 87,833 completions,
100 lists and 10,000 distinct tasks survived the run and Lists migration
to version 2. Peak RSS was 398,032 KiB. The disposable package was removed.

| Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10–420 | 22829 | 17.32 | 17.54 | 190.53 | 80 | 15 |
| Entire capture, 4.38–432.00 | 23807 | 17.32 | 17.54 | 329.04 | 82 | 17 |

The longest interval during playback overlapped a 149.04 ms `rebuild-3`
at 156.17 s. All 60 `callback-3` and `rebuild-3` spans over 25 ms began
100–300 ms into a second relative to Start. The workout saves a recovery
checkpoint once per wall-clock second and at phase changes. These traces
do not time that write independently. There were no explicit `collection`
spans in the window. The VM can also collect within callbacks. Two more
gaps of 329.04 and 121.25 ms occurred near Results at 431.44 and 431.77 s.

The 10–420 s window contained 22,420 `request-layout-*` spans, median
2.09 ms. The old progress binding requested an update on every tick while
passing a fraction to a 0–100 control. The Linux native pose test matched
1,800 samples across both guides and reduced allocation per sample from
7,876 to 589 bytes. This run still had more long pauses than build 334.

## Build 338 on Moto with timed storage commits

Breeze `cd61c1902` selected Practice `8bd4f1b8`. Use the same local SDK
links, large guest fixture, route and timing method as build 336. The ARMv7
AOT APK SHA-256 was
`676ef576411d8cc2c29b229b50bd13a98ea313628ee535330ca3c9fb6fe4fa0a`.
The ZX image SHA-256 was
`15fdc1954accb5ce79ba4063280f373b1766ceb5621e699b846f03850b6b40f0`.
The refresh period was 17.129 ms and the battery was at 34 °C. Times
below are in ms.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Habits | 110.55 | 223.81–225.82 |
| Statistics | 288.95 | 421.35–423.36 |
| Fixture 1 | 182.76 | 366.97–368.98 |
| Practice | 34.94 | 87.44–89.45 |
| Workout | 73.31 | 173.24–175.25 |
| Start 7-Minute Workout | 84.82 | 260.05–262.06 |

The progress bar filled in proportion at a quarter, half and three quarters.
Results showed 7m 00s.

| Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10–420 | 23061 | 17.32 | 17.41 | 156.05 | 55 | 14 |
| Entire capture, 4.23–432.07 | 24049 | 17.32 | 17.41 | 363.66 | 57 | 16 |

This build logs a `data-commit` span around each SQLite COMMIT of the scalar
app data. The 10–420 s window held 460 commits on the frame thread, median
9.90 ms, p95 35.71 ms and maximum 113.55 ms. All 37 Practice frame callbacks
over 25 ms contained one, and the commit was a median 95% of their time. The
rest of those callbacks took at most 4.08 ms. The recovery draft is the write
that repeats every second.

Commits over 10 ms overlapped 33 of the 55 intervals above 50 ms and 9 of the
14 above 100 ms. No commit over 10 ms or explicit collection overlapped the
other 22 and 5. The causes of those remain open.

## Build 339 on Moto with background draft saves, partial run

Breeze `43977982d` selected Practice `0c702f4f`, which saves the workout
recovery draft through the document store. Its worker thread syncs the file.
Same fixture, route and timing method as build 338. The ARMv7 AOT APK
SHA-256 was
`55d8156363a9341a34a217c606f359b442ec2358eb619930d5df9f3fdda64f02`.
The ZX image SHA-256 was
`bbb1331e6c6fd4cfe762a351092b9ac8e686827c873b135cb52c5750fc9d7d21`.
The battery was at 29 °C.

The Moto left USB 153 s into the workout. The seven-minute result, data audit,
frame intervals and the planned force-stop recovery check are missing, and the
disposable package could not be removed. Compare only the callback spans from
10–140 s, which both logs cover. Times are in ms.

| Frame callback, 10–140 s | Build | Count | p95 | Max | >25 ms | >50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Practice `callback-3` | 338 | 6639 | 2.80 | 115.69 | 9 | 3 |
| Practice `callback-3` | 339 | 6321 | 2.32 | 5.14 | 0 | 0 |
| All `callbacks` | 338 | 7323 | 8.27 | 118.73 | 18 | 5 |
| All `callbacks` | 339 | 7373 | 7.05 | 111.24 | 3 | 2 |

Scalar commits fell from 145 to 9, the longest 0.06 ms. Two callbacks of
107.15 and 111.24 ms remain at 18.77 and 91.25 s. Practice took at most
1.34 ms of each and no logged commit, tree or layout ran inside them, so their
cause is still open. Repeat the full run before comparing frame gaps.

## Less memory per guided frame, Linux only

Practice `2fa009ce` updates the workout countdown in place, keeps the shadow,
lights and canvas size between frames, and works out each position once.
The other exercises now save their recovery draft on the storage worker too
(`a3f77551`). Less memory per frame means fewer collections, which are the
likely cause of the two remaining callbacks above. That link is not proven.

`practice/tests/normal-frames-native.c` with `PRACTICE_HEAP=1` measured the
last 120 of 240 steady frames of the packaged app, with the versions Breeze
pins. Both versions drew the same scene and pixels in all 365 checked steps of
each exercise.

| Exercise | Before, bytes per frame | After | Less |
| --- | ---: | ---: | ---: |
| Workout | 23,355 | 9,768 | 58% |
| Yoga | 16,705 | 14,063 | 16% |
| Tai Chi | 44,146 | 34,332 | 22% |

The Workout had rebuilt its whole view for every second of the countdown. It
rebuilt twice in the frames before and not at all after. The phone runs follow.

## Build 340 on the Pixel 4a

The same route ran on a wireless Pixel 4a with Android 13 and an arm64 AOT
build of Practice `2fa009ce`, SHA-256
`b65735d8824aa6dd90ef438ed189293f0c231ab63b51c5606735df5ff8e2e9d0`. The phone is
faster than the Moto, so compare neither table with builds 336–339. Startup of
the seeded activity took 347 ms. Times are in ms.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Habits | 30.40 | 77.29–79.29 |
| Statistics | 76.30 | 129.64–131.64 |
| Fixture 1 | 45.91 | 140.92–142.92 |
| Practice | 11.57 | 61.81–63.81 |
| Workout | 21.19 | 51.73–53.74 |
| Start 7-Minute Workout | 27.66 | 112.15–114.15 |

| Window (s) | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10–420 | 24680 | 16.60 | 16.62 | 49.82 | 0 | 0 |

No Practice callback passed 4.32 ms. The progress bar was right at a quarter,
half and three quarters, and Results showed 7m 00s. All 200 habits, 87,833
completions, 100 lists and 10,000 tasks survived. Peak RSS was 477,928 KiB.
After a force-stop the app offered to resume the workout. Resume was checked
in build 341 and continued in the first exercise.

Results then froze for 2,049 ms while its first frame was captured. The glow
behind the page called `hypotl` for every pixel, and arm64 calculates a long
double in software. Ziran now uses double precision and fills the pixels past
the glow directly. Build 341 drew the same step in 70 and 73 ms with an
identical glow. Under a profiler, a second run of build 340 took 2,091 ms. The Moto spent about
215 ms there in builds 336 and 338, where a long double is a double.

## Build 341 on Moto with less memory per guided frame

Practice `2fa009ce` with the faster gradients, same fixture, route and timing
method as build 338. The ARMv7 AOT APK SHA-256 was
`205a6ea1ebf2f78493ff72f52ab6a128b35c4e027edd638d8a7bbe30e146b260`. The
battery was at 26 °C, 8 °C cooler than for build 338. This PC was busy with
other builds during the run. Times are in ms.

| Tap | Dispatch CPU | First response |
| --- | ---: | ---: |
| Habits | 113.00 | 217.58–219.59 |
| Statistics | 282.72 | 415.51–417.52 |
| Fixture 1 | 187.04 | 387.01–389.03 |
| Practice | 35.26 | 113.04–115.05 |
| Workout | 74.78 | 152.64–154.65 |
| Start 7-Minute Workout | 82.97 | 238.37–240.40 |

| 10–420 s | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Build 338 | 23061 | 17.32 | 17.41 | 156.05 | 55 | 14 |
| Build 341 | 23324 | 17.32 | 17.43 | 467.66 | 36 | 9 |

The longest Practice callback fell from 115.69 to 18.86 ms. The nine intervals
above 100 ms were:

- Four without app work over 25 ms, including the longest two (468 and
  225 ms). The app drew 30 and 16 frames on time inside those two, so the
  compositor or the sampling lost them.
- Three with frame callbacks of 114, 122 and 290 ms at 42, 307 and 178 s.
  Build 338 had five such callbacks above 110 ms without a logged cause. The likely
  cause is a full collection: Ziran collects early only on a frame where
  nothing changes, and a guided session has none. No span proves this yet.
- One with a 156 ms view rebuild at 105 s. Build 338 had one of 144 ms.
- One with a 59 ms shell callback at 96 s.

Results showed 7m 00s, all fixture data survived, and after a force-stop the
app offered to resume. Peak RSS was 415,012 KiB. Opening Results took 148 ms
in the `capture` step.

## Builds 342–344: garbage collection in the guided session

The test repeated the full 7-minute workout with 200 habits, 87,833 history days and
10,000 tasks. Build 342 adds timers to Ziran's old collector. Build 343 frees memory
in small steps and marks with up to three helper threads. Build 344 starts those
threads earlier and is the version in
[zx-runtime d4ca2dcd](https://git.waozi.xyz/ziran/zx-runtime/commit/d4ca2dcd741898bf1fdd2e3d7109bc4e20330b40).

| 10–420 s | Intervals | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Build 341 | 23324 | 17.32 | 17.43 | 467.66 | 36 | 9 | 415,012 |
| Build 342 | 23576 | 17.32 | 17.39 | 190.65 | 8 | 4 | 412,496 |
| Build 343 | 23588 | 17.32 | 17.42 | 86.77 | 10 | 0 | 380,100 |
| Build 344 | 23599 | 17.32 | 17.39 | 103.93 | 10 | 2 | 424,156 |

Each session had three collections in this window:

| Build | Mark (ms) | Longest free step (ms) | Longest frame gap at each collection (ms) |
| --- | --- | ---: | --- |
| 342 | 69.9, 57.6, 63.5 | 59.0 | 190.6, 155.9, 155.9 |
| 343 | 40.1, 34.8, 43.2 | 3.4 | 51.9, 52.0, 51.9 |
| 344 | 31.6, 34.2, 31.8 | 2.2 | 52.1, 52.0, 52.0 |

This proves the collector caused three of the four gaps above 100 ms in build 342. The
165 ms view rebuild there contained a collection. Build 341 and 342 run the same
collector, so the difference between their totals is variation between runs.

Build 344 still had two 104 ms gaps: one without app work and one with a 48 ms tree
build at 105 s. Each run also had a gap of 242–329 ms at 431 s, when the
workout ended, without logged app work. Build 345 below explains the last one.

The Pixel 4a run did not happen: its battery was at 10 % and a system dialog covered
the app.

## Build 345: the end of the guided session

The gap at the end is the first drawing of Results. In build 344 its capture took 144 ms,
but labels, pictures and controls only 15 ms of that. Most of the rest was the glow behind
the page, with a square root and a mix of colors for each pixel. Ziran UI
[dec64388](https://git.waozi.xyz/ziran/ziran-ui/commit/dec64388f9bd7a8fbd5b5c54b5df171e7e6ab6a1)
takes these colors from a table. A test on the Moto drew a similar glow in 278 ms without
the table and in 41–52 ms with it, and 13.2 million random pixels were identical.

The test repeated the full 7-minute workout with the data of build 344.

| Build | Intervals 10–420 s | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 344 | 23600 | 17.32 | 17.39 | 103.93 | 10 | 2 | 424,156 |
| 345 | 23603 | 17.32 | 17.39 | 86.62 | 11 | 0 | 419,456 |

| At the end | First gap (ms) | Second gap (ms) | Results capture (ms) |
| --- | ---: | ---: | ---: |
| 344 | 277.1 | 86.6 | 144.0 |
| 345 | 190.5 | 104.0 | 75.0 |

Building the Results view (27 ms), its tree (49 ms) and its layout make up the rest of the
first gap. All 87,833 history days and 10,000 tasks were kept, and the app offered to
resume a workout after a force-stop.

## Build 346: a shorter pause when Results opens

Results now shows the mood choice after the session is saved, one frame later than the rest.
Before that it could not be used, and the habit offer pushed it down. Ziran UI
[6bed8f16](https://git.waozi.xyz/ziran/ziran-ui/commit/6bed8f16ace46d7330d84edd6f7c4eb93ed8dcd7)
also paints radial gradients outward from the center and mirrors the other half: a similar glow
took 21 ms before and 10 ms after on the Moto, with 13.2 million identical random pixels.
Ziran 0.14.1 does not contain that commit, so a build with 0.14.1 draws the glow as before.

One full 7-minute workout with the data of build 345:

| Build | Intervals 10–420 s | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 345 | 23603 | 17.32 | 17.39 | 86.62 | 11 | 0 | 419,456 |
| 346 | 23561 | 17.32 | 17.38 | 104.08 | 10 | 1 | 411,720 |

| At the end | First gap (ms) | Second gap (ms) | Results capture (ms) |
| --- | ---: | ---: | ---: |
| 345 | 190.5 | 104.0 | 75.0 |
| 346 | 121.3 | 103.9 | 54.8 |

What is left in the first gap: view 20 ms, tree 32 ms, layout 7 ms, capture 55 ms. The second gap
adds the habit offer and the mood choice. All 87,833 history days and 10,000 tasks were kept.

## Builds 351 and 352: exercises change without a page build, and a small glow

Practice [9283698e](https://git.waozi.xyz/waozi/practice/commit/9283698e8836f221d4bf944b63cd7517271bd5f4)
changes the exercise texts, progress and wall or chair in place. Only the Previous button that
turns on at the first rest still builds the page (52 ms, once). The glow of Results is drawn at a
quarter of its size and scaled: 3.4 ms instead of 43.5 ms, with colors at most 3 of 255 apart.

One full 7-minute workout each, with 200 habits, 87,833 history days and 10,000 tasks, all kept:

| Phone and build | Intervals 10–420 s | Median (ms) | p95 (ms) | Max (ms) | >50 ms | >100 ms | Peak RSS (KiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Moto 346 | 23567 | 17.32 | 17.38 | 86.63 | 9 | 0 | 411,720 |
| Moto 351 | 23611 | 17.32 | 17.38 | 103.86 | 5 | 1 | 411,452 |
| Pixel 4a 345 | 24688 | 16.61 | 16.63 | 33.25 | 0 | 0 | 502,952 |
| Pixel 4a 352 | 24692 | 16.60 | 16.62 | 33.21 | 0 | 0 | 496,980 |

The 104 ms on the Moto fall on a screenshot of the test at 315 s. The app drew on in that time.

When Results opens, the first gap on the Moto was 87 ms after a short workout (156 ms with the
large glow, build 350) and 104 ms after the full one. The habit offer and the mood choice follow
after the save, 121 and 191 ms later. Nothing moves on the screen then. On the Pixel the gaps at
the opening are 50 ms and then up to 117 ms; those also contain times without anything to draw.
The builds use the Ziran checkout of that night, which also fixes a faint line across cards and
buttons with a border. That fix is in neither Ziran 0.14.1 nor 0.14.2.

After build 352 the Previous and Next buttons update in place too, so the first rest no longer
builds the page. On the Moto, build 358 still built it there, because a button that turns on gets
its handlers back: 84 ms for that frame. Since build 360 the handlers stay and the frame takes
34 ms. Practice `09b7e8f1`.

Results on the Moto after a first short workout, when the habit offer also appears, one run each:

| Build | Gaps over 50 ms (ms) | Together |
| --- | --- | ---: |
| 360 | 103.9, 121.2, 103.9 | 329.0 |
| 361 | 103.9, 121.2 | 225.1 |

Build 360 read the history while it was being saved and so waited 75 ms for the disk. Build 361
shows the history from before the save until the save is done. It also turns background playback
off one second later. The other two gaps are the page builds with their layout and drawing. All
records were kept. Peak memory was 404,344 KiB for 360 and 396,260 KiB for 361.

A screen recording of build 361 showed "Saving the session." flash for about 0.1 s over every
Results page, with Discard gray. Since Practice `7187307f` the message appears only when a save
takes a second. The recording of build 362 shows neither. Peak memory was 387,560 KiB.

About 1.1 s after the second Results page opens, the app builds pages for 181–223 ms and again
for 84–98 ms, with no change on the screen. That is `nextPage` in `src/shell/ahead.ts`: after a
quiet second Breeze builds each page that was not open yet once, so its first visit is fast. It
starts only if the last build of the visible page fits in one frame. After the first workout it
took about 34 ms, after the second about 11 ms. A touch ends the work.

Builds 363 (Moto) and 364 (Pixel 4a), Practice `7187307f`, Ziran `b6334d45f` with zx-runtime
`dc419f878`, newer than the release pins. Touches aimed at that work, from the event to the
app's handler:

| Phone | Logged touches | Median (ms) | Longest (ms) |
| --- | ---: | ---: | ---: |
| Moto, Apps page after the start | 9 | 15.8 | 20.4 |
| Pixel 4a, Practice after the start | 27 | 3.5 | 12.0 |

The Moto dropped part of its log, so most of its touches are missing, and no logged touch is
proven to fall inside a page build. Two short workouts on each phone kept all records. Peak
memory was 382,424 KiB on the Moto and 503,480 KiB on the Pixel. Results on the Moto had gaps of
103.9 and 138.5 ms after the first workout, and 34.6 and 103.9 ms after the second. They are the
build, layout and drawing of the page, and of the cards that follow the save.

On the Pixel 4a (build 364), the longest gap between displayed frames as Results opened was
49.8 ms after the first workout and 16.7 ms after the second. For each opening, match the two
`rebuild-3` events in `ZX_UI_WORK` to the SurfaceFlinger presentation timestamps. Count from the
frame just before the first rebuild through the last frame before the screen went idle. The
rebuilds began 105.563 and 251.414 seconds after the first recorded frame, respectively. These
are two transitions in one run. The idle time after the page settled is excluded.

## Builds 363–372: four attempts at the Results gaps, none kept

January 1, 2027. The same two short workouts on the Moto, one run per build, with Ziran master
`b6334d45f` to `71808dc78` and zx-runtime `dc419f878`. These are newer than the release pins.
Gaps are the times between displayed frames as Results opens, in order:

| Build | Change | First workout (ms) | Second workout (ms) |
| --- | --- | --- | --- |
| 363 | before | 104, 139 | 35, 104 |
| 372 | habit offer and faces one frame apart | 52, 121, 52 | 156 |
| 367 | and idle frames free garbage in steps of 6 ms | 87, 87, 52 | 35, 35, 104, 173 |
| 369 | and no early collection for 250 ms after a page change | 156, 225, 69 | 35, 69 |
| 371 | 372 and the save sent before the page is drawn | 121, 52, 52 | 156, 35 |
| 365 | 372 and live bindings only while saving | 69, 191, 35 | 139 |

No build lowered the longest gap of both workouts. Earlier builds ranged from 104 to 173 ms, so
one run per build cannot show small gains. All of these changes were removed. Peak memory was
360,156–415,388 KiB.

What fills the time, from a trace of build 366 and the logs:

- First workout: building, laying out and drawing the page for the first time takes about 64 ms,
  starting the save 22 ms, and the cards after it about 66 and 50 ms.
- Second workout: a garbage collection falls between the page and the cards. Marking took
  57–66 ms in one piece. Freeing already works in steps; marking does not. Delaying the collection
  moved it into the page of the first workout.

A lower gap needs marking in steps in zx-runtime, and less work to draw rounded boxes and faces
(2–4 ms each) in Ziran.

The first runs of builds 368 and 369 are left out. Another app on the phone restarted every 3–6 s,
and Breeze's thread waited 4–7 s for a processor instead of about one. On the Pixel 4a build 370,
the same code as 369, had one gap of 33 ms after the first workout and none above 30 ms after the
second.

## Marking in steps needs a write barrier

January 1, 2027. The 57–66 ms of marking cannot be split safely in zx-runtime `dc419f878`. If the
program runs between two steps, it can move a value from a place not yet marked into one already
marked. The collector would then free a value in use. Nothing tells the collector about such a
write: the interpreter, compiled code, SDK and modules store straight into `items`, `globals` and
the data of module values. A text search finds about 1,300 candidate lines in zx-runtime, zx-runner,
`src` and `modules`, including stores that would need no change. Every real one, and the
code that the compiler emits, needs a barrier first. Freeing in steps needs none, as nothing can
reach those values.

More helper threads do not help either. A test program marked 180,005 values on the Moto, three
runs of 24 collections per setting, after 10 ms of sleep each:

| Helper threads | Median marking time of each run (ms) |
| ---: | --- |
| 1 | 21.4, 21.9, 21.9 |
| 3 (the present setting) | 18.5, 18.6, 19.0 |
| 5 | 17.4, 22.2, 19.7 |
| 7 | 23.1, 23.3, 21.9 |

This measures the number of threads only. The heap of Breeze differs. No SDK code was changed, so
there is no new app comparison.

## Builds 373 and 374: rounded boxes drawn in half the time

January 1, 2027. Ziran master `ef63e4289`, zx-runtime `dc419f878`, Practice `8d079370`, newer than
the release pins. Build 374 adds only ziran-ui `16d931a5`. It computes the edge pixels of rounded
boxes without square roots, divisions and samples that cannot change them. Old and new code gave
the same pixels for 60,000 random boxes on Linux and 4,000 on the Moto.

Time to draw one box in the app, from logged spans (the Moto dropped most of its log, so these
are single values or small groups):

| Box (pixels) | Build 373 (ms) | Build 374 (ms) |
| --- | --- | --- |
| 52 × 53 | 2.6 | 1.3 |
| 53 × 52 | 2.6 | 1.4 |
| 59 × 59 | 2.9, 2.9, 2.9, 3.0 | 1.5 |
| 375 × 84 | 5.1 | 2.6 |
| 590 × 84 | 5.2, 5.3 | 2.7, 2.8 |

Two short workouts per run with the same seeded data, five alternating runs per build. "Total" is
the time from the first gap above 30 ms to the page at rest. "Longest" is the longest gap between
displayed frames in it:

| Opening | Build | Total of each run (ms) | Median | Longest of each run (ms) | Median |
| --- | --- | --- | ---: | --- | ---: |
| First | 373 | 208, 208, 260, 191, 191 | 208 | 104, 104, 139, 104, 139 | 104 |
| First | 374 | 208, 139, 243, 156, 208 | 208 | 156, 104, 139, 121, 104 | 121 |
| Second | 373 | 35, 69, 52, 52, 139 | 52 | 35, 69, 52, 52, 104 | 52 |
| Second | 374 | 35, 52, none, 35, none | 35 | 35, 52, none, 35, none | 35 |

The first opening is not proven faster: its medians did not fall. The second had no gap above
52 ms in build 374. The spread between runs is larger than the time saved. Peak memory was
361,624–402,332 KiB in build 373 and 375,476–424,400 KiB in build 374. All habits, days, lists and
tasks were kept. Of three compared Results screens of build 374, all matched build 373 except for
the workout's duration in one.

Builds 373 and 374 did not verify the saved sessions on the phone. For repeat measurements,
use `benchmarks/moto-short-workouts.py`. After each timed opening it checks the guest history
document for one new `workout_full` record and verifies that the earlier session is still present.
The default `workout_short` check is for the separate 3-Minute Workout preset. Run both
`python3 -B benchmarks/check-practice-stages.py` and `python3 -B benchmarks/moto-short-workouts-test.py`
for the offline checks.

## Breeze 47cda262c: Results after two shortened 7-Minute Workouts

January 1, 2027, Moto e6 play (Android 9, ARMv7), offline test package, three complete runs of
`benchmarks/moto-short-workouts.py` with one APK (`ffa367ce`, image `df950ee2`). Each run starts
fresh with 200 habits (87,833 days) and 10,000 tasks and does two 7-Minute Workouts in one app
start, skipping steps near the end. Practice stores them as `workout_full`, so the script checks
for that. The 3-Minute Workout (`workout_short`) was not run.

| Run | First opening: gaps over 30 ms | Total | Second opening: gaps over 30 ms | Peak RSS |
|---|---|---|---|---|
| 1 | 103.9, 103.9 ms | 207.8 ms | 34.6 ms | 399,464 KiB |
| 2 | 86.6, 121.3 ms | 207.9 ms | 34.7 ms | 411,188 KiB |
| 3 | 52.0, 138.6 ms | 190.5 ms | 51.9 ms | 390,228 KiB |

After the first opening the guest history held one workout, after the second it held two. All
habits, days, lists and tasks were kept in every run. The medians, 207.8 and 34.7 ms, match those of
build 374. There is no matched older build here, so this shows no new gain.

Two attempts before these stopped in the script and give no complete pair. The first expected
`workout_short`. The second waited for a frame after Results came to rest, and none came. Their
first openings had gaps of 34.6 and 103.9 ms, 138.5 and 138.6 ms in total.

Inputs: SDK `5f10789fc`, compiler `3c12be00` with another session's uncommitted changes to its type
checking and Java frontend (diff SHA-256 `336fe876`, the same before and after the build), Practice
`54a2bc13`, Habits `2cf399c3`, Lists `b19c9491`.

## Breeze 7f2ce4813 with Ziran 54772926d on Moto

On January 1, 2027, `benchmarks/moto-short-workouts.py` ran once on the Moto e6 play
(ARMv7, offline debug package, AOT, frame timing). The pinned compiler `0d9b98bd` and its
frontends passed the host check. The APK (`f0896366`) contained the same image (`972d8ef5`)
as the direct release preflight. The earlier timing APK above used a different image.

| Shortened 7-Minute Workout | Results gaps over 30 ms | Total | Workouts saved so far |
|---|---|---|---|
| First | 51.9, 86.6 ms | 138.5 ms | 1 |
| Second | 121.3 ms | 121.3 ms | 2 |

Both saves occurred in one process. The guest retained 200 habits, 87,833 days, 100 lists and
10,000 distinct tasks. Peak RSS was 416,784 KiB. The script removed the test package and
confirmed it was absent. Both openings exceeded the 50 ms frame gap target. The second was
slower than all three earlier runs. A matched comparison is needed to isolate the cause and
assess memory growth.

## Complete 3-Minute Workouts on Moto

On January 1, 2027, `python3 -B benchmarks/moto-short-workouts.py --three-minute OUTPUT_DIRECTORY`
ran twice on the Moto e6 play. Each offline ARMv7 debug install used AOT and frame timing,
with two uninterrupted workouts in one process. SurfaceFlinger reported a 17.13 ms refresh
period. Battery temperatures at the start were 31 and 34 °C. No thermal status was available.

| Breeze | Workout | Results gaps over 30 ms | Total to rest | Frames after rest | Peak RSS per run |
|---|---|---|---|---:|---:|
| `7f5fa124b` | First | 86.6, 103.9 ms | 190.5 ms | 0 | 408,524 KiB |
| `7f5fa124b` | Second | 34.6 ms | 51.9 ms | 6 | |
| `196295de8` | First | 51.9, 138.6 ms | 190.5 ms | 0 | 390,100 KiB |
| `196295de8` | Second | 86.6, 34.6 ms | 121.2 ms | 0 | |

After the first full second without a presentation, count every further presentation in the
recording separately. Before the change, six more frames followed the second opening. The
first of those runtime frames took 275.4 ms and included two tree builds. The earlier pinned
7-Minute retest also had six late frames on its second opening. Breeze now leaves other tabs
and Practice home dialogs unprepared while Results is visible. Neither opening showed any
late frames in the updated run. Both Results screens matched the original pixels below the
Android status bar.

The opening itself still misses the 50 ms gap target. In the updated first opening, building
the two trees took 28.3 and 25.1 ms, layout took 12.5 and 12.0 ms, and scene capture took
18.4 and 24.2 ms. In the second opening the initial tree took 61.1 ms, up from 12.9 ms.
One pair cannot establish an opening speed or memory improvement. The trace does not
identify the cause of the longer tree build.

In both runs the guest history contained one `workout_short` record after the first workout
and two after the second, each exactly 180 seconds. Both guests retained 200 habits, 87,833
days, 100 lists and 10,000 distinct tasks. The script removed both installs and confirmed
absence. APK and image SHA-256 prefixes were `2348cfe4` / `ee85e68d` before the change and
`843a9c09` / `71085ef5` after. Both used local links, Practice `54a2bc13`, Ziran `89b31b6af`
and compiler checkout `69b4595e`. The Java frontend had concurrent uncommitted edits.
These development builds do not establish release-pin performance.

## Moto ARMv7 drawing of matching corners

On January 1, 2027, Ziran UI `5b6e53f` replaced repeated sampling of identical corners with
reflection. On ARMv7 Android, NEON reverses eight pixels at once. A tile spanning one axis
can reflect along that axis. A complete box can reuse a single quadrant. Gradients, uneven
borders and inset shadows still need independent sampling.

A native test compared `16d931a5`, reflection in C, and reflection with NEON on the Moto
e6 play. Each column gives mean microseconds per whole box across nine batches of ten draws
after warmup, rotating the order each batch. All boxes had a one-pixel solid border and
premultiplied output. These timings exclude GPU upload, page layout and presentation.

| Width × height | Radius | Previous | Reflection in C | Reflection with NEON |
|---|---:|---:|---:|---:|
| 52 × 53 | 26 | 1,300 | 389 | 388 |
| 53 × 52 | 26 | 1,297 | 327 | 327 |
| 59 × 59 | 29 | 1,504 | 381 | 379 |
| 375 × 84 | 42 | 2,298 | 613 | 596 |
| 590 × 84 | 42 | 2,315 | 637 | 608 |
| 512 × 84 | 42 | 2,309 | 628 | 605 |
| 396 × 74 | 15 | 981 | 288 | 270 |

Most of the gain came from sampling fewer pixels. NEON saved another 3–6% on the four
wide boxes. On Linux and again on the Moto, 2,200 varied boxes and tiles in both alpha
formats matched the previous pixels and stride padding in all 4,400 comparisons. Eight
Linux gradient and shadow controls also matched the previous hashes.

The first app run still spent 1.4–1.8 ms on each of three 59 × 59 boxes and about 2 ms
on each of two wide buttons. The original restriction to radii in multiples of 1/256 px
excluded some scaled radii. Ziran UI `50db8f9` checks the exact positions of the
outer, inner and background edges independently along each axis. Its 13,000 comparisons
per platform passed, including radii within a quarter pixel of half the short side.
With a scale of 720/411 in the native test, a 59 × 59 box with a 16 CSS pixel radius took
377 µs instead of 1,507 µs. A 296 × 70 box with a 20 CSS pixel radius took 489 µs instead
of 1,918 µs. These are isolated draws, separate from the measurements in Breeze.

Both offline ARMv7 AOT runs used Breeze `eaecc592b`, Practice `54a2bc13`, the same app
image (`71085ef5`) and local compiler `44687633`. The APKs contained the NEON instructions
in the native renderer. Ziran moved from `6838e4da3` to `c18e04aec` between builds, which
also moved the text and process modules. The Breeze release SDK pin stayed unchanged.
The battery started at 32 and 34 °C respectively. Thermal status was unavailable.

| Ziran UI | First Results gaps | First total | Second Results gaps | Second total | Peak RSS |
|---|---|---:|---|---:|---:|
| `5b6e53f` | 86.6, 103.9 ms | 190.5 ms | 155.9 ms | 155.9 ms | 431,176 KiB |
| `50db8f9` | 52.0, 138.5 ms | 190.5 ms | 138.7 ms | 138.7 ms | 423,372 KiB |

On the first opening, the two scene captures went from 18.0 and 23.0 ms to 14.3 and
17.7 ms. No rounded box crossed the renderer's 1 ms reporting threshold in the updated
opening. Building the summary and then the saved page took 24.7 and 23.1 ms, with 9.1
and 12.4 ms for layout. The habit offer depends on the stored session and the mood
choices appear once the pending write ends. The first opening still took 190.5 ms.

The second opening had a different pattern. In the revised run the two trees took 14.0
and 8.3 ms. There were several short runtime frames with callbacks during the 138.7 ms
without a new presentation. That gap does not measure a continuous draw or a disk write.
Trace the save request, receipt and subsequent presentation together to separate them.
One run per build cannot establish an opening or memory improvement. Both missed the 50 ms
gap target. The final peak RSS was 8.5% above the preceding section's 390,100 KiB, beyond
the 5% limit in that single comparison. Repeat with matched compiler inputs.

Each run used two complete 180-second workouts, a reported refresh period of 17.13 ms and
one process. Each workout was saved exactly once. Both guests retained 200 habits, 87,833
days, 100 lists and 10,000 distinct tasks. Neither run showed late frames. Both pairs of
Results screenshots matched below the status bar. The script removed both test installs
and checked absence. APK SHA-256 prefixes were `3cb78930` and `e3c5e44b` respectively.

## Saving during the first Results paint

January 1, 2027. Two full 3-Minute Workouts per build on the Moto e6 play, one process
per pair. `moto-short-workouts.py --three-minute` used the offline ARMv7 AOT package,
the same 17.13 ms reported display period, Ziran `c18e04aec`, UI `50db8f9` and compiler
`44687633`. The first row is the previous measurement above. The release SDK pin remains
`54772926d`. Times measure gaps between presentations, including any wait for storage.

| Breeze / Practice | First gaps (ms) | First total (ms) | Second gaps (ms) | Second total (ms) | Peak RSS (KiB) |
|---|---|---:|---|---:|---:|
| `9e6f1536f` / `54a2bc13` | 52.0, 138.5 | 190.5 | 138.7 | 138.7 | 423,372 |
| `b48d868c7` / `b2c172bc` | 51.9, 121.2 | 173.1 | 52.0, 155.9 | 207.8 | 424,208 |
| `c7af12011` / `a0590773` | 86.6, 103.9 | 190.6 | 51.9, 34.6 | 86.6 | 411,412 |

The middle build starts a local save before painting Results when the writer is free.
It reads projected history directly and drops references to the completed animation.
The final build consumes the initial pending reply immediately. On the first ready
frame it asks for the receipt by ID and reads back history. Recovery still requires
both a successful receipt and the matching stored session before clearing the draft.

The first opening still builds the summary and then the saved page. Those trees took
22.7 and 24.3 ms on the final build, layout 10.5 and 12.8 ms, and capture 15.6 and
20.6 ms. The longest gap shrank, but the first total was unchanged. The second opening
had trees of 30.9 and 8.7 ms. Neither opening met the 50 ms maximum gap target.
One pair per build cannot establish a repeatable latency or memory improvement.

Peak RSS was already 411,412 KiB during the first workout on the final build. Neither
Results opening raised it. Resident memory on the home card and after each workout was
364,800, 356,756 and 322,032 KiB. Peak was 2.8% below the preceding section's 423,372
KiB but still 5.5% above the earlier 390,100 KiB reference with other build inputs.
The final build logged 24 and 20 runtime frames taking 152.2 and 148.5 ms in seconds
2–6 after the last presentation. These are frame spans, not CPU time. All four new
openings had zero late presentations.

The two new APK / image SHA-256 prefixes were `9f1e9eea` / `56b697a9` and `90d476fc` /
`79fbc523`. Starting battery temperatures were 31 and 33 °C. Both runs stored each
180-second workout exactly once, retained 200 habits, 87,833 days, 100 lists and
10,000 distinct tasks and verified removal of the test package. Corresponding Results
screens were pixel-identical below the status bar. The private Linux fixture passed
all 19 badge cases, including the check that alerts stay off until re-enabled.

## Moto memory during two complete workouts

January 1, 2027. Each fresh offline ARMv7 AOT install ran two full 180-second workouts
in one process on the Moto e6 play. The command was
`python3 -B benchmarks/moto-short-workouts.py --three-minute OUTPUT_DIRECTORY`.
The reference is Breeze `c7af12011` from the preceding section. Memory is in KiB.
Paired readings follow workout order. Playback samples were taken after 140 seconds.

| Build | Home RSS | Playback RSS | Results RSS | Peak RSS |
|---|---:|---:|---:|---:|
| Reference | 364,800 | — | 356,756 / 322,032 | 411,412 |
| Release unused pages | 347,656 | 308,028 / 310,708 | 322,432 / 324,720 | 392,680 |
| Cache workout properties and equipment | 354,524 | 328,484 / 322,764 | 343,852 / 334,956 | 413,004 |
| Limit growth between collections | 343,568 | 291,324 / 286,648 | 278,560 / 294,936 | 349,400 |

The first build also avoided copying the full history of habit days and released the
finished workout's frame callback. The second reused property names and equipment in
the native pose reader. The final runtime schedules collection after at most 32 MiB
of new heap growth on 32-bit hosts. Peak RSS reached 349,400 KiB during the first
workout and stayed there through both saves, 62,012 KiB (15.1%) below the reference.
Only one pair ran per build. Repeat with matched compiler inputs to check the gain.

| Build | First gaps (ms) | First span (ms) | Second gaps (ms) | Second span (ms) |
|---|---|---:|---|---:|
| Reference | 86.6, 103.9 | 190.6 | 51.9, 34.6 | 86.6 |
| Release unused pages | 51.9, 103.9 | 155.8 | 103.9 | 103.9 |
| Cache workout properties and equipment | 34.7, 51.7, 104.1 | 346.5 | 34.6 | 51.9 |
| Limit growth between collections | 155.9, 104.0 | 259.9 | 121.3 | 121.3 |

Spans include normal frames between gaps. In the 346.5 ms span the first gap occurred
during animation and the final two gaps covered 155.8 ms. Across all six recorded
playback segments (roughly the last 40 seconds, excluding the final 700 ms), no gap
exceeded 50 ms. The final build's playback maxima were 34.8 and 34.7 ms.

Both Results openings on the final build were slower than the reference and missed
the 50 ms maximum gap target. Neither opening logged a collection. A 32.5 ms mark
phase ran 9.39 seconds before the first opening. The first page callback took 56.7 ms.
Building the summary and confirmed page took 68.6 and 26.7 ms, layout took 12.7 and
12.5 ms and capture took 19.8 and 18.2 ms. The second opening's trees took 11.3 and
7.3 ms. Frame callbacks continued between builds. These traces do not isolate save time.

| Breeze | Practice | SDK base | ZX runtime tested | APK SHA-256 prefix |
|---|---|---|---|---|
| `9c4fdaf41` | `a4b223f4` | `a30d2c33d` | `121574a` | `0b4bb8aa` |
| `7bd247cd7` | `03171822` | `2db233be6` | `121574a` | `70db4955` |
| `7bd247cd7` | `03171822` | `3512c396a` | `3da7872` | `fa0e1af7` |

All three used Habits `f3f8d56`, UI `50db8f9` and image SHA-256 prefix `2c8572b6`.
The first and last builds included local runtime changes identified by their eventual
commits above. The shared compiler moved from `34dc4e4a` to Java/JVM changes committed
as `b298c4e5` during the last build. The release SDK pin remains `54772926d`.

Each workout saved exactly once. Each guest retained 200 habits, 87,833 days, 100 lists
and 10,000 distinct tasks. Corresponding Results screens matched pixel for pixel below
the status bar. There were no late presentations. Removal of all three test installs
was verified.

## Moto playback ownership and session encoding

January 1, 2027. Each fresh install ran two full 180-second workouts in one
process on the Moto e6 play. We ran the same two offline ARMv7 AOT APKs in
opposite orders with `moto-short-workouts.py --three-minute`. The update frees
the native player on teardown, reuses one frame wrapper per run and encodes the
session once. A player occupies 4,872 bytes in the Linux native test. Freeing it
alone cannot explain a difference of several MiB on the phone.

| APK | Breeze | Practice | SDK base | APK / image SHA-256 prefixes |
|---|---|---|---|---|
| Control | `e2b0855e9` | `03171822` | `6e9e0468c` | `717a901336` / `2c8572b6` |
| Updated | `39a19d1dd` | `d934f678` | `3837512ea` | `f6c84d891e` / `d8aa17bc` |

Both builds used runtime `3da7872`, UI `c4cdbe6` and compiler `63f4c226` with
local type checker and Java edits. The SDK parent moved between builds. The
release pin remains `54772926d`. Each repeat matched its original APK hash.

| Order and starting battery temperature | First Results gaps (ms) | Second Results gaps (ms) | Peak RSS (KiB) | Playback maxima (ms) | Runtime thread CPU (s) |
|---|---|---|---:|---|---|
| Control, 31 °C | 51.9, 121.2 | 121.2 | 365,452 | 34.7 / 34.7 | 101.25 / 101.04 |
| Updated, 34 °C | 103.9, 51.9 | 34.8 | 350,752 | 34.7 / 51.9 | 102.05 / 105.22 |
| Updated, 36 °C | 51.9, 155.9 | 34.6 | 351,188 | 34.6 / 34.6 | 101.27 / 103.92 |
| Control, 36 °C | 34.6, 51.9, 121.3 | 86.6 | 356,116 | 34.7 / 34.8 | 101.01 / 105.21 |

Results columns list individual display gaps over 30 ms in the final 700 ms.
The first opening missed the 50 ms maximum gap target in every run. The final
control's 34.6 ms gap started before the first Results rebuild, stretching the
measurement window to 363.7 ms. The last two gaps covered 173.2 ms. In the two
updated runs, the first opening spanned 155.8 and 207.8 ms. The second opening
met the target both times, with one gap around 35 ms each time.

Breeze builds the summary first and updates the page after confirming the save.
The slower updated run spent 20.9 and 20.2 ms building those trees, down from
29.7 and 25.3 ms in the faster run. The interval from the end of the first
capture to the next rebuild grew from 16.9 to 106.3 ms. During the 155.9 ms
gap, frame, capture and submit spans covered 71.9 ms. The remaining 84.0 ms
cannot be attributed to storage from this trace. None of the eight openings
logged garbage collection.

Playback maxima cover roughly the last 40 seconds before the Results window.
One of 9,808 updated intervals exceeded 50 ms. It overlapped a 43.7 ms mark
phase about 42 seconds before the second page settled. The controls had no
such gap. Mean callback time per runtime frame during the second workout was
5.54 and 5.29 ms in the controls and 6.04 and 5.89 ms in the updated runs.
Runtime thread CPU over each full measurement including the wait after Results
averaged 102.13 s before and 103.12 s after. Mean peak RSS fell from 352.3 to
342.7 MiB. Both controls had already reached peak RSS by the home card. Two
runs per APK cannot establish the cause of the CPU or memory differences.

All eight workouts saved once. Each guest retained 200 habits, 87,833 days,
100 lists and 10,000 distinct tasks. Corresponding Results screens matched
pixel for pixel below the status bar. No late frames appeared. The harness
verified removal of all four disposable installs.

## Keeping Results mounted through save confirmation

January 1, 2027, Moto e6 play. Each row used a fresh offline ARMv7 AOT install,
two complete 180-second workouts in one process and the same seeded history.
Run `python3 -B benchmarks/moto-short-workouts.py --three-minute OUTPUT_DIRECTORY`.
The repeated samples used the same verified APK hashes in reverse order.

| Build | Breeze | Practice | Local runtime | APK / image SHA-256 prefixes |
|---|---|---|---|---|
| Control | `e081df01d` | `431ade75` | `3da7872` | `3a50e1076f` / `cdd22648b5` |
| Mounted controls | `eb6de05b0` | `c64ebfb2` | `ac30148` | `388acacdaa` / `f84647ed1d` |
| Stable card styles | `3be882634` | `60213482` | `ac30148` | `d1fb9fa59b` / `35e19ac88b` |
| Retained elements | `0cfa7fe72` | `5bcc10b2` | `0b9473b` | `2ba7fe1d7a` / `20c41bed88` |

These are local builds. The compiler changed during the series and included
uncommitted edits. The last build used the compiler checkout at `f3e72375`.
Breeze pins SDK `9d4a48478` with runtime `9fa98d3` for release builds. The
updated local runtimes include that change and later work. This comparison
cannot isolate the cost of any single optimization.

The Results columns give individual display gaps over 30 ms in the final
700 ms. Playback maxima cover approximately the preceding 40 seconds. CPU
is time on the runtime thread from starting the workout through the wait
after Results. Paired readings follow workout order.

| Build and starting battery temperature | First gaps (ms) | Second gaps (ms) | Peak RSS (KiB) | Playback maxima (ms) | CPU (s) |
|---|---|---|---:|---|---|
| Control, 32 °C | 51.9, 138.7 | 52.0 | 360,868 | 34.6 / 34.7 | 101.26 / 105.19 |
| Mounted controls, 33 °C | 103.9, 86.6 | 138.5 | 346,472 | 51.9 / 34.6 | 102.64 / 97.72 |
| Stable card styles, 34 °C | 155.9, 104.1 | 34.6, 138.5 | 352,420 | 86.6 / 34.6 | 102.30 / 100.48 |
| Stable card styles, 37 °C | 103.9, 52.0 | 34.7, 34.5 | 355,676 | 34.7 / 34.7 | 102.34 / 104.02 |
| Control, 37 °C | 86.6, 103.9 | 34.6 | 349,612 | 34.7 / 34.7 | 100.77 / 105.80 |
| Retained elements, 37 °C | 121.2, 34.7 | 103.9 | 357,812 | 34.7 / 34.6 | 100.34 / 100.78 |
| Retained elements, 37 °C | 121.3, 34.6 | 121.2 | 358,504 | 34.7 / 34.7 | 101.51 / 102.93 |

The control built the page at workout completion and built it again on save
confirmation. The intermediate versions still requested another tree when
the second workout had no habit offer. The final version keeps the actual
card elements through confirmation and lets a pack scan proceed without
rebuilding Results. Each of its four openings logged one tree and a layout
request for the controls. Those requests took 16.5 and 16.7 ms on the first
workout, 3.5 and 3.4 ms on the second. The private desktop recovery test
also checks the receipt frame on both workout presets.

Time from the first measured gap to the last presentation fell from 190.6
and 190.5 ms to 156.0 and 155.9 ms on the first opening. The second opening
regressed from 52.0 and 34.6 ms to 103.9 and 121.2 ms. In those last two
gaps, 78.2 and 94.2 ms were outside logged frame, capture and submit work.
Frame callbacks continued before confirmation. The traces do not measure
how much of that interval the durable write took. No collection mark
overlapped an opening. The longest gap still exceeds the 50 ms target.

Mean runtime thread CPU per workout fell from 103.26 to 101.39 seconds.
Mean peak RSS increased from 346.9 to 349.8 MiB. In both final runs the
home card had already reached at least 357,352 KiB, above the 330 MiB
target. Two samples per APK give limited evidence about repeatability.
The collector now spreads immutable image text marking across allocation
steps. Mutable references still require a single tracing pass.

Across seven installs all 14 workouts saved exactly once. Each guest kept
200 habits, 87,833 days, 100 lists and 10,000 distinct tasks. Corresponding
Results screens matched pixel for pixel below the status bar. There were no
late presentations. Each run verified removal of its disposable package.

## Moto Results timing at the storage worker

January 1, 2027. The offline ARMv7 AOT test used the retained Results build's
portable image `20c41bed88fde435f097dcfbaf0a556b8f3d7174674ef1157b6cbedbb366d175`.
The diagnostic APK was `f345577d28a165e1ce94098899e78a9be6d1a381a52ddc164123593a4a4494d1`.
The native binary differs from the earlier test. The local SDK and compiler had
moved, and temporary probes in the POSIX storage worker recorded monotonic times
for enqueue, job start and end, and the two `fsync` calls. They recorded operation
kind, status and byte counts without document contents. Memory samples used
`/proc` and `dumpsys meminfo` outside the measured end of each workout.

Each run of `moto-short-workouts.py --three-minute` played two full workouts.
All durations below are milliseconds. Queue measures the history write waiting
behind the final recovery checkpoint. Flush is the part of history write time
spent syncing the file and parent directory. Controls measures the layout request
on confirmation. The display span starts at the first gap over 30 ms. These
columns overlap and cannot be added together.

| Run and workout | Draft write | History queue | History write | Flush | Results tree | Controls | Display span |
|---|---:|---:|---:|---:|---:|---:|---:|
| A, first | 57.0 | 39.4 | 69.0 | 67.6 | 33.8 | 15.7 | 190.5 |
| A, second | 10.3 | 0.1 | 15.5 | 13.9 | 16.2 | 3.9 | 51.9 |
| B, first | 56.6 | 43.1 | 98.4 | 97.1 | 32.4 | 18.0 | 207.8 |
| B, second | 7.6 | 0.2 | 15.3 | 13.7 | 17.3 | 3.4 | 51.9 |

`finishWorkout` queues a final recovery draft and then the session. One
storage worker handles both. On the first workouts the session became durable
51.7 and 84.0 ms after the initial Results capture ended. On the repeats it
finished 8.5 and 9.2 ms before that capture ended. The confirmation frame
started 7.6–14.5 ms after durability across all four openings. The empty draft
write started after confirmation processing began. Its duration is outside the
wait for the receipt. No collection overlapped an opening.

In run B the history document grew from 7,110 to 7,754 bytes. Its awards
occupied 6,353 bytes both times. Of 165 regular recovery writes in the four
playback windows before the final 700 ms, 38 took over 50 ms. The median was
15.2 ms, the 90th percentile 77.1 ms and the maximum 112.0 ms.

The earlier 103.9 and 121.2 ms repeat spans did not recur. A delayed receipt
fits the earlier callbacks, but those runs had no worker probes. The display
span also depends on which frame first crosses 30 ms. From the start of the
frame that built Results to the last presentation, the repeats took 94.8 and
94.5 ms. For future tests, time both the first visible summary and the moment
its controls become usable from the same workout completion event.

A useful next test is a single durable transaction for session completion
and recovery state. Preserve the last recoverable draft until commit, keep the
session ID stable and acknowledge only a successful commit. Test a process kill
on either side of commit, a full disk, concurrent edits and seeking back during
the final animation. A seek can still change the result during that animation.

Each of the four workouts saved exactly once. Each run kept 200 habits,
87,833 days, 100 lists and 10,000 distinct tasks. Corresponding Results
captures matched below the status bar. No playback gap exceeded 34.7 ms in
the sampled intervals before the last 700 ms.

## Moto memory by stage and packaged assets

Each fresh guest opened Habits once, then the test stopped that package and
restarted it with the specified data. The route through Lists and Practice ended
on the 3-Minute Workout card. Peak RSS is the high water mark of the restarted
process through that card. Graphics is Android's separate memory category at the
card and should not be added to RSS. All values are MiB.

| Guest data | Peak RSS | Card RSS | Card anonymous RSS | Card file RSS | Card graphics |
|---|---:|---:|---:|---:|---:|
| Fresh guest | 272.2 | 248.1 | 124.1 | 123.7 | 67.8 |
| 200 habits and 87,833 days | 321.9 | 294.1 | 171.0 | 122.8 | 57.0 |
| 100 lists and 10,000 tasks | 304.3 | 264.1 | 141.4 | 122.5 | 55.6 |
| Both, A | 338.8 | 304.1 | 184.8 | 119.0 | 65.1 |
| Both, B | 348.4 | 309.3 | 185.4 | 123.7 | 54.2 |

The full runs peaked at 342.6 and 348.4 MiB. Both were within 4 MiB of
those peaks before starting a workout. The single-condition samples indicate
where to investigate and cannot isolate every allocation. The Habits v1 test
document was 13,635,414 bytes. Its UTF-16 text alone needs 27,270,828 bytes.
`habits/data/document.ts` keeps the original text for conditional updates.
`compact-days.c` temporarily converts the envelope to UTF-8 and builds a record
for every day. The existing history format limits edits to changed days, but
`restoreHistory` still reads the full base. A bounded reader could retain the
validated generation and range index and materialize only requested rows.
Any change must preserve conflicting edits, day order, backups and recovery.
Each of the five tests verified that its disposable package was removed.

The 31.06 MiB diagnostic APK used 16.17 MiB for the compressed native library,
10.12 MiB for `app.zx` and 3.66 MiB for the two guide files. The Android host
keeps the 19.32 MiB uncompressed ZX buffer open. The image reader borrows binary
resources from it and copies text into UTF-16 strings. Matching text literals of
at least 150 units against packaged translation sources by SHA-256 identified
393 catalogs occupying 6,267,265 bytes in the image and 6,269,562 bytes of string
payload. The same sources use 3,769,166 bytes as UTF-8. These are byte counts,
not measured RSS savings.

All 204 binary literals had distinct hashes. The 174 WebPs and 16 PNGs use
4.09 MiB encoded. Their full RGBA sizes sum to 91.73 MiB if decoded together.
The two VRMs are separate from the image. Each contains eight textures.
Their RGBA totals are 14.5 and 16 MiB before mipmaps. Three textures match across guides,
accounting for 160,540 repeated encoded bytes. This inventory cannot determine
which textures were resident. Three's background parser temporarily copies the
selected VRM, then releases that copy when it joins the worker.

## Moto after paging history and saving a workout once

On 2027-01-01 one fresh diagnostic run of `moto-short-workouts.py --three-minute`
played two complete workouts on the Moto e6 play at 31 °C starting temperature.
Breeze `1de43a0f3` used Ziran `3dc46c391` with local type checker, Java and JVM
edits present. The ARMv7 APK SHA-256 was
`011aa6d17bea67b050b5e1aa56f12eebf6ef62d2d72f1a415bbeba71c56abeee`.

| Stage | RSS (MiB) | Peak so far (MiB) | Longest playback interval (ms) | Longest Results interval (ms) | Start of Results frame to final presentation (ms) |
|---|---:|---:|---:|---:|---:|
| Workout card | 282.2 | 306.2 | | | |
| First Results | 287.4 | 306.2 | 34.7 | 103.9 | 181.7 |
| Second Results | 272.3 | 316.7 | 34.9 | 34.6 | 94.7 |

Peak RSS was 25.9–31.7 MiB below the previous two full runs. This sample
combines all changes. It cannot assign the difference to any one of them.
The second opening matched the earlier 94.5–94.8 ms. Building the Results tree
took 43.5 and 16.8 ms, and the confirmation layout requests took 12.9 and
3.5 ms. The raw threshold spans were 606.1 and 51.9 ms. The first started
with a 34.6 ms interval during playback and included several hundred milliseconds
of smoothly presented frames before Results began. It overstates the wait.
Each workout saved once. All 200 habits, 87,833 days, 100 lists and 10,000
distinct tasks remained. The test removed the disposable package.

The APK was 32,750,902 bytes. Its ZX image was 17,990,152 bytes (17.16 MiB),
10,620,535 compressed. Matching resource lengths and bytes found each of the
393 packaged UTF-8 catalogs exactly once (3,769,166 bytes combined), with no
matching wide-string literals. The compressed image size barely changed.
