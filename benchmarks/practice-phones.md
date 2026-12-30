# Practice on physical Android phones

Build 282 is the dual-ABI reference. Build 284 includes the [retained short drag](https://git.waozi.xyz/ziran/ziran/commit/7dfdc365d9113f4dfd8d6ca3c6d132347b0b57e3) and [NEON scan](https://git.waozi.xyz/ziran/ziran/commit/9dd5fc00261274bc14cf157f87a50f4e31389854). Both use the same Practice source. Build 283 also tried whole-slide caching. Its [Moto result](moto-banners.md#build-283) led to removal of that app change. These are development builds from a shared SDK checkout. Compare them as complete builds.

Run from Breeze with the offline debug `xyz.waozi.inbx` timing APK. Choose `pixel4a` or `moto` and a new directory for each run. The harness verifies the hardware, package absence, offline manifest and installed APK hash. It uninstalls the disposable package after each case. Pixel Yoga tests grant notification permission to that installation so Android 13's prompt cannot cover the first pose. The initial interrupted attempt was excluded. Evidence files record the starting battery and APK and ZX digests.

The `swipe` and `full` runs read the test process's `VmHWM` once after all gesture windows. This measures peak resident memory since that process launched. Compare only like-for-like runs on the same phone. `compare-practice-swipes.py` prints the peak RSS change when both traces contain it. Earlier PSS snapshots measure proportional memory at separate moments and cannot establish the peak.

```sh
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk swipe build/pixel-swipes
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk full build/pixel-full
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk yoga build/pixel-yoga
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk repeat build/pixel-repeat
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk dwell build/pixel-dwell
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk lifecycle build/pixel-lifecycle
sh tests/android/build-practice-taps.sh
python3 -B benchmarks/practice-phones.py moto build/breeze-timing-284.apk timed build/moto-timed
python3 -B benchmarks/check-moto-banners.py
python3 -B benchmarks/check-practice-stages.py
```

The Moto uses ARMv7 at 720 × 1560. The Pixel 4a uses ARM64 at 1080 × 2340. Gestures scale by 1.5 on the Pixel, with a separate theme target. The Yoga probe matches the populated runner surface at 664 × 790 or 993 × 1076 respectively. Screenshots verify settled content. Swap completion alone cannot identify the first displayed pose. Player state verifies Android playback activity, without measuring audible cue alignment.

## Yoga tab and Start timing

Run `python3 -B benchmarks/moto-practice-stages.py benchmarks/pixel4a-timed-288.json` or use the corresponding Moto capture. `tab_to_pose_ms` includes the measured wait between taps. `pose_display_ms` starts at Start. `tab_scene_display_ms` measures the first scene after tab selection, which can precede a populated figure. Match each input swap to one enclosing frame and one display timestamp. Leave the result unknown when Start supersedes the tab or the trace omits its frame.

Before the selected-guide banner change, the immediate tab-to-pose interval was 121–124 ms for both guides on Pixel 4a 288. Moto 287 took 556–558 ms for guide 0 and 321–323 ms for guide 1. At a requested two-second dwell, guide 1 took 219–221 ms from Start on Pixel and 418–420 ms on Moto. Each is a single trial. These archives retained frame boundaries only from Start, so tab scene display times are unknown. New captures retain both taps' frame windows.

## Pixel 4a build 284

The [47 windows](pixel4a-banners-284.json) include both themes and the [18 separate windows](pixel4a-transitions-284.json) cover forward, reverse and cancelled drags.

| Card | Presented fps | Gaps over 1.5 refresh periods | UI frame work | Target |
|---|---:|---:|---|---|
| day whm | 60.2 | 0/185 | 3.6 / 4.6 / 7.5 | 393x455 |
| day meditation | 60.2 | 0/184 | 2.5 / 3.5 / 6.4 | 393x455 |
| day patterns | 60.2 | 0/185 | 2.3 / 3.0 / 18.0 | 393x455 |
| day astral_projection | 60.2 | 0/184 | 2.8 / 3.3 / 16.9 | 344x399 |
| day sunsalutation | 60.2 | 0/185 | 2.6 / 3.3 / 6.6 | 393x491 |
| day taichi | 60.2 | 0/185 | 2.6 / 3.3 / 18.3 | 393x455 |
| day workout | 60.2 | 0/185 | 2.5 / 3.3 / 7.4 | 393x455 |
| day workout-short | 60.2 | 0/185 | 2.4 / 3.1 / 6.3 | 393x455 |
| day workout-custom | 60.2 | 0/186 | 2.6 / 3.4 / 6.6 | 393x455 |
| night whm | 60.2 | 0/185 | 3.5 / 4.5 / 19.0 | 393x455 |
| night meditation | 60.2 | 0/185 | 2.7 / 3.6 / 20.5 | 393x455 |
| night patterns | 60.2 | 0/185 | 2.6 / 3.2 / 6.4 | 393x455 |
| night astral_projection | 60.2 | 0/184 | 2.6 / 3.5 / 18.6 | 344x399 |
| night sunsalutation | 60.2 | 0/185 | 2.5 / 3.3 / 6.9 | 393x491 |
| night taichi | 60.2 | 0/186 | 2.5 / 3.2 / 18.7 | 393x455 |
| night workout | 60.2 | 0/185 | 2.6 / 3.2 / 7.0 | 393x455 |
| night workout-short | 60.2 | 0/185 | 2.5 / 3.2 / 7.3 | 393x455 |
| night workout-custom | 60.2 | 0/185 | 2.5 / 3.3 / 6.1 | 393x455 |

| Window | Presentation gaps | Over 1.5 refresh periods | Render through swap | Three draws | Down to fresh presentation |
|---|---|---|---|---:|---|
| both idle | 16.6 / 16.6 / 16.7 | 0/3329 (0.0%) | 16.0 / 16.9 / 18.4 | 3329 | — |
| both swipe | 16.6 / 16.6 / 133.0 | 22/731 (3.0%) | 7.8 / 17.2 / 40.9 | 397 | 29.7 / 52.4 / 52.4 |
| both tab | 16.6 / 16.6 / 49.8 | 8/192 (4.2%) | 16.2 / 20.6 / 30.5 | 169 | — |
| both rest | — | — | — | 0 | — |
| day idle | 16.6 / 16.6 / 16.7 | 0/1664 (0.0%) | 16.0 / 16.9 / 17.9 | 1664 | — |
| day swipe | 16.6 / 16.6 / 133.0 | 12/362 (3.3%) | 7.4 / 17.5 / 32.8 | 186 | 31.0 / 50.1 / 50.1 |
| day tab | 16.6 / 16.7 / 49.8 | 4/81 (4.9%) | 16.2 / 20.6 / 30.5 | 71 | — |
| day rest | — | — | — | 0 | — |
| night idle | 16.6 / 16.6 / 16.7 | 0/1665 (0.0%) | 16.0 / 17.0 / 18.4 | 1665 | — |
| night swipe | 16.6 / 16.6 / 99.8 | 10/369 (2.7%) | 8.1 / 17.2 / 40.9 | 211 | 29.7 / 52.4 / 52.4 |
| night tab | 16.6 / 16.6 / 49.8 | 4/111 (3.6%) | 16.2 / 20.2 / 26.4 | 98 | — |
| night rest | — | — | — | 0 | — |
| theme taps | 16.6 / 49.8 / 116.5 | 4/46 (8.7%) | 16.3 / 27.7 / 33.0 | 51 | — |

| Card | Hands-off frames | Hands-off gaps | PSS MiB | Swipe gaps | Longest swipe silence | Down to fresh |
|---|---:|---|---:|---|---:|---:|
| day whm | 186 | 16.6 / 16.6 / 16.7 | 315.8 | 16.6 / 33.2 / 133.0 | 133.0 | 26.848 |
| day meditation | 185 | 16.6 / 16.6 / 16.6 | 310.2 | 16.6 / 33.2 / 116.5 | 116.5 | 17.338 |
| day patterns | 186 | 16.6 / 16.6 / 16.7 | 315.8 | 16.6 / 33.2 / 99.6 | 99.6 | 25.348 |
| day astral_projection | 185 | 16.6 / 16.6 / 16.6 | 321.1 | 16.6 / 33.2 / 66.4 | 66.4 | 37.765 |
| day sunsalutation | 186 | 16.6 / 16.6 / 16.6 | 322.9 | 16.6 / 16.6 / 16.6 | 16.6 | 31.008 |
| day taichi | 186 | 16.6 / 16.6 / 16.6 | 321.0 | 16.6 / 16.6 / 16.6 | 16.6 | 32.847 |
| day workout | 186 | 16.6 / 16.6 / 16.7 | 333.2 | 16.6 / 16.6 / 16.6 | 16.6 | 37.185 |
| day workout-short | 186 | 16.6 / 16.6 / 16.6 | 332.8 | 16.6 / 16.6 / 33.2 | 33.2 | 28.269 |
| day workout-custom | 187 | 16.6 / 16.6 / 16.6 | 332.5 | 16.6 / 16.6 / 33.2 | 50.1 | 50.086 |
| night whm | 186 | 16.6 / 16.6 / 16.6 | 357.0 | 16.6 / 49.8 / 66.4 | 66.4 | 32.996 |
| night meditation | 186 | 16.6 / 16.6 / 16.6 | 354.1 | 16.6 / 33.2 / 99.8 | 99.8 | 30.387 |
| night patterns | 186 | 16.6 / 16.6 / 16.6 | 353.0 | 16.6 / 16.6 / 66.4 | 66.4 | 29.669 |
| night astral_projection | 185 | 16.6 / 16.6 / 16.6 | 356.9 | 16.6 / 16.6 / 99.8 | 99.8 | 38.053 |
| night sunsalutation | 186 | 16.6 / 16.6 / 16.6 | 356.4 | 16.6 / 16.6 / 16.6 | 16.6 | 21.119 |
| night taichi | 187 | 16.6 / 16.6 / 16.6 | 350.4 | 16.6 / 16.6 / 16.6 | 16.6 | 25.135 |
| night workout | 186 | 16.6 / 16.6 / 16.6 | 356.3 | 16.6 / 16.6 / 33.2 | 33.2 | 22.419 |
| night workout-short | 186 | 16.6 / 16.6 / 16.7 | 353.5 | 16.6 / 16.6 / 16.6 | 16.6 | 21.001 |
| night workout-custom | 186 | 16.6 / 16.6 / 16.6 | 353.1 | 16.6 / 16.6 / 33.2 | 52.4 | 52.444 |

| Tap | Dispatch CPU | Dispatch wall | Release to swap | Release to next presentation after swap |
|---|---:|---:|---|---|
| toggle-0 | 65.2 | 70.6 | 99.7–101.7 | 140.2–142.2 |
| day/tab/sunsalutation | 31.9 | 39.2 | 54.6–56.6 | 55.5–57.5 |
| day/tab/taichi | 18.2 | 19.6 | 31.0–33.0 | 36.5–38.5 |
| day/tab/workout | 28.1 | 29.7 | 50.3–52.3 | 73.5–75.5 |
| toggle-1 | 68.6 | 72.2 | 95.6–97.6 | 151.1–153.1 |
| night/tab/whm | 21.5 | 22.5 | 40.7–42.7 | 44.4–46.4 |
| night/tab/sunsalutation | 22.5 | 25.4 | 38.7–40.7 | 53.7–55.7 |
| night/tab/taichi | 16.3 | 19.6 | 41.0–43.0 | 44.8–46.8 |
| night/tab/workout | 7.0 | 7.2 | 30.0–32.0 | 36.1–38.1 |

PSS started at 318.4 MiB, reached 376.5 MiB in samples and ended at 370.9 MiB.

## Swipe comparisons

Build 282 is before and 284 is after. The Pixel omits most scheduled settle markers. Use `python3 -B benchmarks/compare-practice-swipes.py --release BEFORE AFTER` to measure both phones at the same callback. The longest gap includes the interval spanning the callback. Motion and landing have separate distributions. Each pair uses its own phone's refresh period and theme.

### Pixel 4a

The [baseline](pixel4a-transitions-282.json) and [runner changes](pixel4a-transitions-284.json) both passed 14 card changes. The two cancelled drags kept their cards. Neither rebuilt the tree or repeated layout on 284. Their longest silences were 49.8 and 49.8 ms before, then 16.6 and 49.8 ms.

The release callback marks the boundary in both captures.
14 matching changes at 16.667 ms per refresh. Times are median / p95 / worst in ms.

| Measure | Before | After |
|---|---:|---:|
| Motion intervals | 16.6 / 16.6 / 16.6 | 16.6 / 16.6 / 16.6 |
| Longest gap across or after landing | 66.4 / 132.9 / 132.9 | 66.4 / 133.0 / 133.0 |
| Tree work per release | 7.6 / 23.4 / 23.4 | 8.4 / 24.4 / 24.4 |
| Layout work per release | 4.6 / 6.7 / 6.7 | 5.4 / 7.0 / 7.0 |

### Moto e6 play

Both cancelled drags held the selected card. The longest silences changed from 69.2 and 69.2 ms to 34.6 and 34.6 ms.

The release callback marks the boundary in both captures.
14 matching changes at 17.129 ms per refresh. Times are median / p95 / worst in ms.

| Measure | Before | After |
|---|---:|---:|
| Motion intervals | 17.3 / 17.4 / 34.7 | 17.3 / 17.4 / 17.9 |
| Longest gap across or after landing | 103.8 / 190.5 / 190.5 | 138.6 / 173.4 / 173.4 |
| Tree work per release | 40.5 / 147.8 / 147.8 | 34.0 / 135.6 / 135.6 |
| Layout work per release | 34.4 / 48.0 / 48.0 | 33.2 / 49.2 / 49.2 |

### What happens during landing

The carousel mounts the active card and its two neighbours. In Workout (three cards) every change reuses the same set. In Meditation (four cards) a new neighbour enters on every change. The median longest presentation gap across or after callback entry differs by group.

| Group | Changes per build | Moto 282 → 284 (ms) | Pixel 282 → 284 (ms) |
|---|---:|---:|---:|
| Meditation | 8 | 164.6 → 164.5 | 99.7 → 108.0 |
| Workout | 6 | 43.3 → 52.0 | 16.6 → 16.6 |

For each gesture, find the adjacent swaps with the greatest difference between completion times where the second ends after callback entry. Count UI captures entirely between the first swap returning and the next render starting. On 284, seven of eight Moto Meditation changes contain 7–9 captures. All eight on Pixel contain 4–6. Every Workout change on both contains one. The first Moto WHM change is different. Its tree and layout end at +138 and +175 ms and the renderer starts again at +185 ms. The traces show when work overlaps. They cannot identify why the renderer waits or which captures it replaces. Check offscreen scene preparation and the render queue before attributing the difference to a specific asset.

## Yoga startup

Each row has three starts with guide 0. The first follows a visit to Lessons. The next two reopen the app after force-stop, with Yoga saved as the selected card. All trials include two seconds of presentations after the first populated runner swap. The largest gap spans input through that window, including the handoff between banner and runner. Times are ms.

| Phone and build | First swap | Reopen 1 | Reopen 2 | Largest presentation gap |
|---|---:|---:|---:|---:|
| [Pixel 4a 282](pixel4a-yoga-282.json) | 79.5–81.5 | 49.6–51.6 | 55.6–57.6 | 66.4 |
| [Pixel 4a 284](pixel4a-yoga-284.json) | 83.8–85.8 | 58.3–60.3 | 54.2–56.2 | 66.45 |
| [Moto 282](moto-yoga-282.json) | 128.5–130.5 | 185.8–187.9 | 208.7–210.7 | 155.84 |
| [Moto 284](moto-yoga-284.json) | 143.2–145.2 | 197.3–199.3 | 201.1–203.2 | 138.54 |

Both builds passed the silent control and Android player checks for both guides on each phone. The longest Moto gap shrank while the first two swaps took longer. The three trials do not establish a general startup speedup.

## Restart in one process

`repeat` uses a fresh offline install per guide. It checks the saved Yoga selection, verifies that the progress bar stops for a second and moves after resume, exits the unfinished session, then presses Start again in the same process. The first and second populated swaps are independent samples. The captures show the selected figure in each runner before and after the restart.

| Phone and build | Guide | First swap (ms) | Repeat swap (ms) | Largest gap (ms) |
|---|---:|---:|---:|---:|
| [Pixel 4a 284](pixel4a-repeat-284.json) | 0 | 49.1–51.1 | 61.3–63.3 | 66.44 |
| [Pixel 4a 284](pixel4a-repeat-284.json) | 1 | 190.0–192.0 | 133.8–135.8 | 66.44 |
| [Moto 284](moto-repeat-284.json) | 0 | 140.7–142.7 | 79.7–81.7 | 121.44 |
| [Moto 284](moto-repeat-284.json) | 1 | 335.2–337.2 | 389.1–391.1 | 121.23 |

On the second Moto start, guide 1 took two tree passes and twelve recorded layout spans before the populated draw. Guide 0 took one tree pass and two layout spans. The short layouts alone do not explain the difference. The runner mesh counts in all four pairs were 32 for guide 0 and 26 for guide 1.

## Two taps on a fresh install

`dwell` selects Yoga and taps Start in one device shell. Each trial uses a fresh install. Targets are the intended separation of the two input commands in ms. The measured interval uses both app input timestamps and their uncertainty. The 249 and 251 ms targets can overlap or arrive on the same side of the warmup threshold. Only the Linux frame clock tests set exact delays from the first Yoga frame.

[Pixel 4a](pixel4a-dwell-284.json) and [Moto](moto-dwell-284.json) on build 284. The last two columns show the longest silence up to the first populated draw and the longest presentation gap from input through two seconds after its swap. All times are ms.

| Phone | Guide | Target | Measured tap interval | Populated swap | Before draw | Whole window |
|---|---:|---:|---:|---:|---:|---:|
| pixel4a | 0 | 0 | 33.2–37.2 | 184.8–186.8 | 83.0 | 83.0 |
| pixel4a | 0 | 249 | 265.4–269.4 | 102.9–104.9 | 28.9 | 66.4 |
| pixel4a | 0 | 251 | 272.6–276.6 | 95.4–97.4 | 30.7 | 66.4 |
| pixel4a | 0 | 2000 | 2025.7–2029.7 | 77.6–79.6 | 24.1 | 66.5 |
| pixel4a | 1 | 0 | 24.4–28.4 | 80.7–82.7 | 20.5 | 99.7 |
| pixel4a | 1 | 249 | 263.5–267.5 | 77.9–79.9 | 20.2 | 49.8 |
| pixel4a | 1 | 251 | 264.7–268.7 | 221.0–223.0 | 99.6 | 99.6 |
| pixel4a | 1 | 2000 | 2020.1–2024.1 | 167.2–169.2 | 83.0 | 83.0 |
| moto | 0 | 0 | 847.1–851.1 | 148.9–150.9 | 79.7 | 121.3 |
| moto | 0 | 249 | 935.3–939.3 | 175.3–177.3 | 95.6 | 121.3 |
| moto | 0 | 251 | 919.2–923.2 | 153.6–155.6 | 86.1 | 121.3 |
| moto | 0 | 2000 | 2187.6–2191.6 | 140.9–142.9 | 94.3 | 121.2 |
| moto | 1 | 0 | 870.1–874.1 | 381.0–383.0 | 103.9 | 103.9 |
| moto | 1 | 249 | 958.4–962.5 | 386.8–388.8 | 156.0 | 156.0 |
| moto | 1 | 251 | 954.7–958.7 | 332.0–334.0 | 121.1 | 121.1 |
| moto | 1 | 2000 | 2118.4–2122.4 | 409.0–411.0 | 121.3 | 121.3 |

The shortest Moto interval was 847–851 ms. Starting a second Android shell input process masks the early Start case on this device. All eight Moto screenshots showed the selected guide.

### Instrumented taps on Moto

[Build 284 captures](moto-timed-284.json) use a test-only Android Instrumentation APK targeting the offline app. It sends both taps through Android from one process and measures the separation again from the app events. The interval begins at the tab tap. The 250 ms warmup starts on the first Yoga home frame, which can be later.

| Phone | Guide | Target | Measured tap interval | Populated swap | Before draw | Whole window |
|---|---:|---:|---:|---:|---:|---:|
| moto | 0 | 0 | 8.3–12.4 | 420.7–422.7 | 207.8 | 207.8 |
| moto | 0 | 249 | 244.8–248.8 | 168.1–170.1 | 70.6 | 103.9 |
| moto | 0 | 251 | 247.4–251.5 | 219.7–221.7 | 122.2 | 155.9 |
| moto | 0 | 2000 | 1997.2–2001.2 | 151.6–153.6 | 106.7 | 155.9 |
| moto | 1 | 0 | 8.9–12.9 | 218.6–220.6 | 193.4 | 225.2 |
| moto | 1 | 249 | 244.7–248.8 | 146.5–148.5 | 86.6 | 86.6 |
| moto | 1 | 251 | 247.3–251.4 | 210.0–212.0 | 109.5 | 138.5 |
| moto | 1 | 2000 | 1997.3–2001.3 | 379.5–381.5 | 155.8 | 155.8 |

Both immediate starts arrived within 13 ms of selection. The 251 ms interval overlaps 250 ms for both guides. Each screenshot showed the selected guide. The slowest populated swap was 423 ms and the longest gap was 225 ms, on different trials. The measurements include test instrumentation. They cannot establish cue alignment or identify the first displayed pose.

## Moto build 287 first displayed Yoga pose

[Eight offline trials](moto-timed-287.json) used PracticeTaps and the shared development checkout with Practice `6e67e191`, Lumi `01542fbc`, Three `54b3280b` and Android first-swap change `f0330e0d6`. All times are milliseconds. Dwell runs from tab selection to Start. Swap and display run from Start to the first populated runner draw's swap return and its exact EGL display timestamp. The ranges reflect input time uncertainty. Pre-draw silence includes the edges of the observation interval. The last column spans Start through two seconds after swap.

| Guide | Target | Dwell | Swap | Display | Pre-draw silence | Longest gap |
|---|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 8.5–12.6 | 519.6–521.6 | 545.0–547.0 | 225.1 | 225.1 |
| 0 | 249 | 245.0–249.0 | 170.0–172.0 | 209.9–211.9 | 76.1 | 121.3 |
| 0 | 251 | 246.7–250.8 | 175.1–177.1 | 206.6–208.6 | 86.7 | 103.9 |
| 0 | 2000 | 1999.4–2003.4 | 175.4–177.4 | 209.1–211.1 | 116.4 | 155.8 |
| 1 | 0 | 10.1–14.1 | 273.0–275.0 | 308.7–310.7 | 196.7 | 242.5 |
| 1 | 249 | 247.3–251.3 | 186.8–188.8 | 234.2–236.2 | 69.2 | 103.9 |
| 1 | 251 | 245.1–249.1 | 243.1–245.1 | 281.2–283.2 | 232.1 | 277.1 |
| 1 | 2000 | 1996.5–2000.6 | 379.5–381.6 | 417.7–419.8 | 138.5 | 138.5 |

All eight screenshots showed the selected guide. Display followed swap by 25–47 ms. No trial proves a start just beyond the 250 ms deadline. Guide 0's immediate trial recorded two model reuses, eight texture decodes and nine uploads starting between Start and draw. Guide 1's two-second trial still recorded seven decodes and eight uploads in that interval. The traces include overlapping work and neighbouring canvases. They cannot assign every upload to the runner or establish audio synchronization. This build changed the app image and instrumentation, so these single observations cannot establish a speedup over build 284.

### Start dispatch and first presentation

Run `python3 -B benchmarks/moto-practice-stages.py benchmarks/moto-timed-287.json` to recompute all eight trials.

The Android host timestamps input swap start and return inside the corresponding frame interval. `moto-practice-stages.py` requires a single containing interval and uses its exact EGL display record. This identifies the first scene submitted for Start. Its timestamp alone cannot prove which controls visibly changed.

In the immediate trials, Start dispatch began 117.8–119.8 ms and 146.3–148.3 ms after the respective taps. Tab selection took 82.7 and 102.8 ms of dispatch time and finished only 9.0 and 8.6 ms before Start dispatch. The other six starts waited 12.8–24.7 ms. Start dispatch itself took 75.7–112.1 ms across all eight runs.

Six first scenes contained the populated pose. In the other two runs the first scene appeared at 250.6–252.6 ms (guide 0, immediate) and 175.3–177.3 ms (guide 1, two seconds). The pose followed 294.4 and 242.4 ms later respectively. This separates the delay before Start dispatch from preparation still outstanding after the first presentation.

## Android lifecycle

`lifecycle` releases the phone lock between two isolated installs. The first sends Back just after Start, dismisses the exit confirmation with Back, delivers `RUNNING_LOW` and presses Home. The second presses Home immediately after Start. Both return through the launcher, check the PID and window mode, then tap Pause. Inspect the foreground screenshots to verify the confirmation, resumed guide and change of button. A trim signal tests the notification path only. It does not reproduce process eviction.

On Pixel 4a build 284, the first run entered pinned mode. The immediate Home run was backgrounded without a pinned window at the two-second observation. Both returned to the correct fullscreen guide in the original process and responded to Pause.

On Moto build 284, both runs entered pinned mode, including Home immediately after Start. Both returned to the original fullscreen process. Screenshots showed the Sun Salutation guide with Pause available, then Play after tapping Pause. Both phones showed the exit confirmation on early Back and returned to the guide on a second Back.

## Pixel 4a build 288

The [18-window swipe run](pixel4a-transitions-288.json) used the offline dual-ABI development APK `84c45943` and image `1cae7e6e` on physical ARM64. Sources at build start were Breeze `ebb105269`, linked Practice `38b94d1e` including Yoga `8185ea26`, Lumi `2f9b85df`, SDK `3a604de1b` and Three `e44adc2ca`. The existing compiler changed on disk from `f6276e8d` to `191d2d99` at 20:49 UTC, after image, native units and service generation at 20:42. Compare complete builds. The packaging, runtime and phone conditions changed together.

All forward, reverse and short drags saved the expected selection. `compare-practice-swipes.py --release` compared 14 actual changes using callback entry in both builds. Values are median / p95 / worst in milliseconds.

| Measure | 284 | 288 |
|---|---:|---:|
| Motion intervals | 16.6 / 16.6 / 16.6 | 16.6 / 16.6 / 16.9 |
| Longest gap across or after landing | 66.4 / 133.0 / 133.0 | 33.2 / 50.0 / 50.0 |
| Tree work per release | 8.4 / 24.4 / 24.4 | 8.7 / 21.1 / 21.1 |
| Layout work per release | 5.4 / 7.0 / 7.0 | 5.6 / 8.1 / 8.1 |

The longest gap was 50.008 ms, just above the 50 ms target. No texture decode events appeared in the 14 change windows. From release callback entry to the display of the first subsequent Three draw, Meditation measured 95.2 / 113.2 / 113.2 across eight changes and Workout 62.2 / 78.8 / 78.8 across six. Build 284 lacks equivalent decode and EGL records. Peak RSS was 367.0 MiB, with no older peak for comparison. The disposable package was removed.

### Pixel 4a Yoga display on 288

[Eight offline starts](pixel4a-timed-288.json) with PracticeTaps. Dwell is the measured time from tab selection to Start. First scene and pose are EGL display times from Start, matched by swap timestamp. Gap covers Start through two seconds after the populated swap. All times are milliseconds.

| Guide | Target | Dwell | First scene | First pose | Longest gap |
|---|---:|---:|---:|---:|---:|
| 0 | 0 | 29.6–33.6 | 89.7–91.7 | 89.7–91.7 | 99.7 |
| 0 | 249 | 243.8–247.8 | 89.4–91.4 | 89.4–91.4 | 66.4 |
| 0 | 251 | 245.8–249.8 | 89.2–91.2 | 89.2–91.2 | 66.4 |
| 0 | 2000 | 1991.8–1995.8 | 103.7–105.7 | 103.7–105.7 | 66.5 |
| 1 | 0 | 30.3–34.3 | 89.2–91.2 | 89.2–91.2 | 66.4 |
| 1 | 249 | 245.9–249.9 | 72.5–74.5 | 72.5–74.5 | 49.8 |
| 1 | 251 | 247.1–251.1 | 88.4–90.4 | 88.4–90.4 | 66.4 |
| 1 | 2000 | 2008.7–2012.7 | 86.5–88.5 | 219.1–221.1 | 82.8 |

All eight screenshots showed the selected guide. Six poses appeared within 100 ms. The requested 249 and 251 ms trials cannot establish the exact warmup boundary. After a two-second dwell, guide 1 reused the parsed model but logged six texture decodes and subsequent uploads. Its first scene preceded the populated pose by 132.7 ms. No other trial logged a decode. Display timing alone cannot establish audible cue alignment.

### Pixel 4a narration and restart on 288

[Three ordinary starts and playback controls](pixel4a-yoga-288.json) displayed the guide at 76.9–78.9, 91.0–93.0 and 96.2–98.2 ms. Android reported playback for both enabled guides and none for the disabled control. Screenshots confirmed the intended guide in all three cases. The Tai Chi Lessons screenshots showed the list moving from Posture and breathing to Stances and Stepping. The input trace did not identify the first changed Lessons frame.

[Same-process restarts](pixel4a-repeat-288.json) passed pause, breath-bar hold, resume, exit and restart for both guides. Guide 0 displayed at 76.6–78.6 and 76.4–78.4 ms with zero texture decodes. Guide 1 displayed at 232.4–234.4 and 153.7–155.7 ms with six texture decodes each time. Returning to the banner and restarting in one process did not eliminate the second guide's delay. All disposable test packages were removed.

Run `python3 -B benchmarks/moto-practice-stages.py benchmarks/pixel4a-repeat-288.json` to compare both starts for each guide. Between the latest possible Start timestamp and the first populated draw, recorded decode and upload intervals covered 106.59 ms and 69.35 ms for guide 1 and zero for guide 0. Overlapping work counts once. These intervals may include neighbouring scenes and do not measure time saved by removing work. A missing model event log yields `null`.

This capture predates the [selected Yoga banner guide change](https://git.waozi.xyz/waozi/practice/commit/c4627837500796952f9412a210f1efb7e0b3e2e6). Repeat both guides on the current build before attributing the same delay to it. Check tab response alongside Start to catch stalls moved to the banner.
