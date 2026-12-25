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
