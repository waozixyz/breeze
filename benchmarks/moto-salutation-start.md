# Sun Salutation cold start on Moto e6 play

The Practice runner used to construct the model immediately. An early tap could
parse the file on the UI thread or wait for the card's background read. Practice
`647ab319` checks readiness before constructing the scene. Back and pause can
respond while the model loads. The session clock waits for pose calculation.

Three alternating process starts per revision, in milliseconds. Each row uses
one Salutation tap in `waozi/practice/figure-frames.test.tsx`, with no card
prefetch. Both debug builds used the same physical ARMv7 Moto, Android 9,
packaged figures and `ZIRAN_ANDROID_INPUT_TIMING=1` and
`ZIRAN_ANDROID_FRAME_TIMING=1`. Process restarts do not clear OS or GPU caches.

| Practice revision | Input dispatch | Tap to first swap return | Tap to first figure-only damage |
| --- | --- | --- | --- |
| 649234e3 | 177.2, 151.5, 151.8 | 362.6, 194.6, 205.1 | 413.3, 359.2, 358.8 |
| 647ab319 | 39.1, 38.5, 37.6 | 65.8, 65.6, 72.5 | 244.0, 256.4, 231.3 |

Use the first `ZX_INPUT` dispatch interval and subtract the Android event time
from its matching swap end. For the last column, take the first `ZX_DAMAGE`
covering just the figure at (27, 352), size 666 by 792. The six settled figure
regions matched pixel for pixel at three seconds. Damage can include preparation
or exclude a pose drawn in a larger update. Neither damage nor swap return proves
when the first complete pose reached the display. These measurements isolate
the runner and exclude the Breeze carousel and session navigation.

## Independent Habits check

A full Breeze ARMv7 debug AOT build at `845e60716` ran `moto-habits.py`
with `--habits 60 --timing` and the offline synthetic guest profile. The
first checkmark took 44.93 ms to dispatch, 67–69 ms to swap and an estimated
111–113 ms to present. The observed durable write interval was 34–44 ms.
Reopening and forced write failure recovery passed.

In this single run the second upward fling interval was 173.21 ms with
609 × 1392 content damage. The other three gestures had only narrow scrollbar
fade updates after gaps above 50 ms. The fling occurred without starting a
Practice session. This rules out the Sun Salutation model wait for that sample,
but leaves the source of the fling delay open.

## Full Breeze shortcut on the Moto, 2026-12-26

`python3 benchmarks/moto-salutation.py` uses the disposable offline `xyz.waozi.inbx`
APK and takes the Moto lock. Build with `sh android/build.sh build` and
`ZIRAN_ANDROID_SIGNING=debug`, `ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbx`,
`ZIRAN_ANDROID_ABIS=armeabi-v7a`, `ZIRAN_ANDROID_INPUT_TIMING=1` and
`ZIRAN_ANDROID_FRAME_TIMING=1`. [Raw intervals and installed APK and ZX hashes](moto-salutation-shortcut.json).
Breeze 8baed8946, Practice 12424f89, Three 4493a412. Local SDK checkout
changed during the build, so the hashes identify this development sample.
The later breathing-circle fix is outside this APK. Distribution scan passed.

The first run used a fresh install. Each following run stopped the process
and kept the test profile and OS caches. All three reported 31 meshes at
664 × 790. Times in ms end at successful EGL swap return.

| Process | First swap to first 3D swap | Largest gap | Shader worker | Swaps during compilation |
| --- | ---: | ---: | ---: | ---: |
| 32243 | 970.52 | 129.00 | 665.10 | 18 |
| 32352 | 995.41 | 162.32 | 685.60 | 18 |
| 32475 | 790.22 | 69.28 | 621.74 | 15 |

All exceeded the 50 ms gap target. The first two largest gaps preceded shader
compilation. The direct shortcut bypasses the Start tap. This measures neither
a visible correct pose nor presentation latency. The older 1,375.17 ms sample
used different sources, so this comparison cannot isolate a particular fix.
The APK was removed after measurement.
