# Rapid Habits scrolling on Moto e6 play

| Android build | Intervals | Median | 95th percentile | Maximum | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.3.3 (212) | 375 | 17.32 ms | 103.91 ms | 259.83 ms | 38 (10.1%) |
| 2.3.5 (214) | 374 | 17.32 ms | 34.68 ms | 121.24 ms | 17 (4.5%) |

On this phone the typical interval stayed the same. The share of intervals
above 50 ms fell by 55%. This run predates the renderer fix in Ziran
71071e8d9. It measures how often Android presented the surface. It cannot
establish that every row was filled or the scrollbar was in the right place.

## Method

Run in version order on the same Android 9 phone. Each direct APK matched
its release catalog. The offline test package used a debug signature, a
separate application ID and a debuggable manifest with Internet access
removed. All packaged assets, bytecode and native libraries compared equal
to their release counterparts. Remove the disposable install after each run.

Use the `moto-habits.py` guest fixture with 60 habits and 26,356 completions,
launch `com.ziran.app.ZxActivity` directly, open Habits, and perform the
standard up, down and two fling probes. Then run three bursts, each with
three pairs of `input swipe 582 1270 582 320 95` and its reverse in one
Android shell. Allow 250 ms after the last swipe and one second between bursts.

For the app's SurfaceView, subtract the pre-burst `dumpsys SurfaceFlinger
--latency` actual presentation timestamps from the post-burst set. Sort the
remaining timestamps and take consecutive differences within each burst.
The rolling buffer holds at most 127 frames and can drop early frames.
Gaps can include input command delays and idle time. Pool the intervals in
`moto-habits-reversals.csv` by version and use nearest rank for p95.
Three bursts on one phone do not establish a general speedup across devices.
