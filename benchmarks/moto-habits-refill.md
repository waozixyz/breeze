# Habits row refill on Moto e6 play

The largest content gap in this diagnostic run was 346.42 ms. The UI thread
spent most of the adjacent refresh building the tree. Only 320 of 1,515 nodes
came from restored regions. The next Android draw and buffer swap took 6.50 ms.
The rendering and UI threads can overlap, so these values do not add up to the
presentation interval.

| Sample during the second upward fling | Time (ms) |
| --- | ---: |
| Prepare and build tree | 247.98 |
| Finish tree through style settlement | 18.67 |
| Complete tree refresh, including both stages above | 268.31 |
| First layout after refresh | 30.29 |
| Next draw and swap | 6.50 |

## Reproduction

Use the offline ARMv7 Android AOT timing package with the 200-habit guest
fixture in `moto-habits.py`. On the Habits surface, perform the standard
200 ms upward and downward swipes, then three pairs of the 90 ms flings
from y=1300 to 250 and back at x=582. Use the script's normal settling
interval between gestures. Take successive actual presentation times from
SurfaceFlinger within each gesture. The five intervals over 50 ms followed
by wide content damage were 121.30, 173.19, 207.80, 346.42 and 190.47 ms.
Four more ended with narrow scrollbar damage and can include idle time.

This was a single diagnostic run on Breeze `d5ee74339` with local Ziran
sources during renderer development, before the flex and CSS changes.
Temporary monotonic timestamps surrounded `zx_ui_tree_refresh` and the
first `bundle_layout_all` call. The build interval started before saving
the previous tree and ended when `build` returned. The restored count sums
descendants transferred by `restore_region`. The final APK omits those
probes. `ZX_FRAME` still provides draw and swap duration in timing builds.
The run identifies expensive work but cannot establish a release speedup.

## Linux check of the mounted row count

With the `ziran/ui` revision `f366d1b` pinned in Breeze `503688e27`, the
same 40 requested indices caused 55 row factory calls through the previous
`retain` configuration and 40 through `mountedRows`. The 15 extra rows
were indices 0 through 14. That is 27% fewer calls for this window. This
check measures work on a fresh mount. It does not measure frame duration,
cache reuse during a fling or Android latency.

To repeat, open a private 392 × 760 Linux window. On the first frame,
create two fresh `VirtualList` instances with 200 rows of height 60 and
a render function that counts calls. Leave both lists unmeasured and give
each a distinct ID. Pass indices 80 through 119 via `retain` on one and
`mountedRows` on the other. Evaluate each list's children binding once.
The automatic window adds `ceil(760 / 60) + 2` rows to `retain`.
The Habits UI regression in `tests/ui.tsx` separately checks the visible
row and both distant ends after jumping 6,000 pixels into a 1,000-row list.

## Follow-up on the same Moto

One eight-gesture run per revision with the 200-habit fixture produced these
SurfaceFlinger intervals over 50 ms associated with wide damage, in order.

| Breeze revision | Change | Intervals (ms) |
| --- | --- | --- |
| `503688e27` | Explicit mounted rows | 173.05, 207.88, 207.54, 138.63, 242.35, 173.11 |
| `1c89b1b08` | Directional reserve | 121.08, 207.84, 190.63, 398.22, 242.50 |

The second run used timing APK SHA-256
`87d81a7f7e0750f8983dbd16d64344bcd08fcd638595b1acd5cf47301ee7053e`.
Android traces ACTION_UP, so these timings measure finger release only.
They exclude the initial touch and moves before release.

| Gesture | Receipt to dispatch (ms) | Dispatch duration (ms) |
| --- | ---: | ---: |
| Swipe up | 2.35 | 2.93 |
| Swipe down | 306.92 | 79.45 |
| Fling up 1 | 116.52 | 101.78 |
| Fling down 1 | 5.58 | 4.03 |
| Fling up 2 | 300.88 | 113.48 |
| Fling down 2 | 7.37 | 4.35 |
| Fling up 3 | 302.29 | 92.57 |
| Fling down 3 | 2.11 | 5.84 |

The third upward fling had no interval over 50 ms between new frames, yet
its release waited 302 ms. The frame series excludes the wait for the first
new frame. Wide damage identifies a nearby swap and cannot establish what
caused a gap. Neither run demonstrates a consistent speedup or meets the
30 ms goal. The timing harness now reports both input phases and counts
intervals over 30 ms by damage type.

## Check-ins on the directional build

A separate `moto-habits.py --timing` run used the same APK and one process
per history size. Times below are milliseconds from Android release to the
first reported presentation after the correlated swap. The ranges reflect
clock uncertainty. A queued buffer can still precede the changed pixels.

| Habits | Open tab | First check-in | Settled 1 | Settled 2 | Settled 3 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 427.49–429.50 | 109.17–111.18 | 82.77–84.78 | 121.26–123.27 | 91.56–93.57 |
| 200 | 734.39–736.40 | 118.93–120.93 | 88.11–90.11 | 81.63–83.64 | 102.25–104.26 |

Settled check-in dispatch alone took 37.51–37.75 ms for 60 habits and
40.21–43.72 ms for 200. All eight check-ins missed 30 ms. Save timings
overlap dispatch and cannot be added to it.

The four gestures per fixture had three wide-damage intervals over 30 ms
with 60 habits and five with 200. Only one exceeded 50 ms (173.28 ms on
the 200-habit upward fling). After process restart, both fixtures passed
the forced write failure, unchanged history, restored cell, error notice,
successful control edit and undo checks. The test APK was removed.

## Reusing the reserve and flattening rows

Breeze `f223956b9` pins Habits `84c31be`. The same four gestures and four
check-ins per history ran on the Moto with ARMv7 timing APK SHA-256
`1af0e9abd337858b797f4c58f95d2d8f0c8024b087cceba30ae4dd7dbf410c4f`.
Each row now has two fewer containers. The row tests cover two 480 px
moves in a 600 px viewport that previously triggered a refill even with
a full screen still available on both sides.

| Habits | Open tab | First check-in | Settled 1 | Settled 2 | Settled 3 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 460.05–462.05 | 106.30–108.31 | 81.80–83.81 | 73.03–75.04 | 69.46–71.47 |
| 200 | 565.65–567.66 | 107.79–109.79 | 99.93–101.94 | 79.93–81.94 | 131.29–133.30 |

The median settled presentation estimate (midpoint of each interval) moved
from 92.57 to 74.04 ms for 60 habits and from 89.11 to 100.94 ms for 200.
Settled dispatch was 31.55–33.43 ms and 39.69–65.73 ms respectively.
One run per build with three settled taps each shows mixed results. It does
not establish a general speedup.

The 60-habit run had three content intervals above 30 ms and none above
50 ms. The 200-habit run had seven above 30 ms, including 86.57 and 52.00 ms
on the upward fling and 207.92 ms on the downward fling. The downward
swipe had no long content intervals but release still waited 151.06 ms.
Both fixtures passed restart, failed-save rollback, notification and
control edit/undo checks. The disposable package was removed.

## Native style reuse

Breeze `57eacc8ff` with Ziran `d399dd495` used the same portable image as
`f223956b9`. Timing APK SHA-256 was
`9176238f82e339d34059a18a0c8138582f48dc92e53848373358712b3f56bc22`.

| Habits | Open tab | First check-in | Settled 1 | Settled 2 | Settled 3 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 503.44–505.45 | 108.90–110.91 | 77.87–79.88 | 74.98–76.99 | 92.71–94.72 |
| 200 | 585.16–587.17 | 117.34–119.35 | 83.27–85.27 | 119.43–121.44 | 86.71–88.72 |

Median settled estimates were 78.88 and 87.72 ms. Settled dispatch alone
was 30.93–33.86 and 41.48–46.04 ms. Neither history met 30 ms. The counts
of content intervals above 30 ms stayed at three and seven. The only one
above 50 ms was 536.89 ms at the end of the 200-habit downward fling.
It followed a scrollbar fade and may include idle time. The final draw and
swap took 4.76 ms. Downward swipe release waited 134.02 and 129.29 ms.
Both histories passed restart and rollback checks. The test APK was removed.

## Keeping prepared rows after short scrolls

Breeze `2fb300a31` pins Habits `f03b898`. ARMv7 timing APK SHA-256 was
`0e6f0d362917e3f74ab98328292a62c6a4552d451db5c1a0a2a85e50da6a9d76`.
At a 600 px viewport, the row test previously failed after moving one row
from offset 6000 to 6060. Four short moves now keep the same 60 prepared
rows. At 6360, less than two screens remain ahead and idle refills once.

| Habits | Open tab | First check-in | Settled 1 | Settled 2 | Settled 3 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 406.72–408.72 | 116.42–118.43 | 85.29–87.30 | 108.28–110.28 | 111.37–113.39 |
| 200 | 574.57–576.58 | 108.71–110.72 | 89.90–91.91 | 95.08–97.08 | 93.61–95.62 |

Check-ins precede scrolling, so they do not exercise the idle change.
Settled dispatch took 34.75–36.24 and 40.72–41.73 ms. Median input to swap
was 70.96 and 66.88 ms. Median input to presentation was 109.28 and
94.62 ms. Swap to presentation added 15.33–46.05 ms across the six taps.

Downward swipe release waited 108.68 and 5.78 ms. Three and five content
intervals exceeded 30 ms respectively. The only content interval over
50 ms was 242.48 ms after a scrollbar fade on the 200-habit downward fling.
Draw and swap took 5.95 ms for that frame. A single run cannot establish
how much of that interval was idle, or a consistent speedup. Both histories
passed restart and failed-save rollback checks. The test APK was removed.

## Repeating the 60-habit check-ins on the same APK

The preceding 109.28 ms median came from three settled taps. The exact same
APK (SHA-256 `0e6f0d362917e3f74ab98328292a62c6a4552d451db5c1a0a2a85e50da6a9d76`)
ran twice on the USB Moto e6 play with `--habits 60 --pairs 8 --runs 2`.
Each fresh install toggled the same day 16 times before any scrolling. Both
runs verified each saved state, restart and failed-write rollback. Excluding
the first tap of each install gave 15 settled taps per run. The two medians
were 82.48 and 82.28 ms. The first taps took 111.43 and 115.12 ms.

| Stage in ms, 30 settled taps | Median | P90 | Maximum |
| --- | ---: | ---: | ---: |
| Android event timestamp to timing hook | 16.00 | 18.01 | 20.00 |
| Timing hook to runtime dispatch | 1.93 | 3.63 | 6.27 |
| Dispatch including UI update | 31.41 | 36.12 | 40.46 |
| End of dispatch to scene submission | 2.41 | 2.63 | 2.73 |
| Submission to swap start | 2.53 | 2.71 | 6.02 |
| EGL swap | 2.89 | 3.47 | 5.11 |
| Swap to next presentation | 23.21 | 31.01 | 34.81 |
| Input to swap | 57.63 | 64.61 | 68.36 |
| Input to next presentation | 82.38 | 90.81 | 91.60 |

The next SurfaceFlinger presentation can be an older buffer. Medians are
independent. The slowest settled tap spent 31.4 ms in dispatch and reached
swap at 56.8 ms, then waited 34.8 ms for the next presentation. No repeat
reached 109 ms. These results do not isolate the cause of the original slow
samples or establish a version regression. The idle window change runs only
after scrolling. For check-ins, split dispatch into handler, binding refresh
and layout timings before choosing a fix. A targeted refresh still walks
the tree for direction and placement checks in `zx_ui_refresh_targets`.

## Targeted renderer validation

Breeze `f369ca057` pins Ziran `9f483eae3` and retains Habits `f03b898`.
The local ARMv7 AOT timing build used the shared checkout while separate
accessibility work was in progress. APK SHA-256 was
`cf16672ac74524e7629363331619fc360755eeb9c818fb1728ae5d2231ac142a`.
The portable image SHA-256 was
`afa7d9f0f96289a5123ed240b1a5bc33e4aba304f9c824ed572e672e314be57b`.
The app image differs from the preceding run, so this comparison cannot
isolate the renderer patch. The module lock did not change.

The USB Moto e6 play ran the same 60-habit test twice with eight pairs
per install. Both installs verified all toggles, reopening, failed-save
rollback, a control edit and undo. The offline test package was removed.
First taps took 118.91–120.92 and 110.76–112.76 ms. Scroll gestures had
two and three content presentation intervals over 30 ms respectively.

| 30 settled taps, ms | Previous median | Median | P90 | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Event to timing hook | 16.00 | 16.00 | 18.00 | 21.00 |
| Hook to dispatch | 1.93 | 2.41 | 4.58 | 5.22 |
| Dispatch including UI update | 31.41 | 30.52 | 33.53 | 35.59 |
| End of dispatch to submission | 2.41 | 2.49 | 2.80 | 2.97 |
| Submission to swap start | 2.53 | 2.54 | 2.77 | 3.61 |
| EGL swap | 2.89 | 2.80 | 3.70 | 4.70 |
| Swap to next presentation | 23.21 | 23.56 | 29.09 | 51.07 |
| Input to swap | 57.63 | 57.92 | 60.56 | 64.18 |
| Input to next presentation | 82.38 | 80.34 | 89.90 | 107.94 |

The slowest settled tap reached swap at 56.87 ms, then waited 51.07 ms
for the next presentation. The median time to swap barely changed. The
native regression test verifies that 189 repeated updates with stable
selector inputs skip text-direction checks on an unrelated element and
that screens without selects skip dropdown preparation. It also checks
that a newly mounted select and automatic text direction still update.

## Matched 60-habit check-ins on Moto e6 play

[Per-tap timings](moto-habits-dispatch.csv) cover two clean guest launches
per build, with 26,356 synthetic days, eight check/undo pairs per launch,
ARMv7 AOT, and input and frame timing enabled. Attempt zero is the first
check-in after opening the tab. The remaining 30 taps per build form the
settled sample. Both APKs contained the identical `assets/app.zx` image
`26081ba40b2a32bdaf703c0fe7b9d0de1264bfc61e8f87d77157cdcde64a93c6`.

| Native build | Timing APK SHA-256 |
| --- | --- |
| Baseline | `bde2e3eb2391860d5f6fdd05a945b8419a3e665d7e63536a0b907c3aa1a6ec0e` |
| Candidate | `68c919f57484f4574c2b5bc5a9e4a30c95ff75fde7df556992f3f8602b5eb862` |

Temporary counters timed the pointer release handler, target refresh,
restyle, full tree refresh, motion and layout. The same probes ran in both
builds, with one log entry after dispatch. Visits count entries into
`layout_in_flow`, including cache hits. They do not count distinct nodes.
Other Android queue and GPU changes landed between builds, so the binding
measurements isolate the UI work more closely than the presentation times.

### Why a cache hit was still expensive

A separate five-tap diagnostic measured a median 9.46 ms inside
`css_cache_get`. On the final three taps all 28 style requests hit the
cache. The keys still needed the results of relative selectors. Material
uses `html:has(.mui-css-baseline)` and `body:has(.mui-css-baseline)`.
The matcher parsed the same scoped selector for every candidate descendant.
[Ziran now parses each selector once per search](https://git.waozi.xyz/ziran/ziran/commit/42e428709c8d3b4f5b2230589628ba481e3fa5ab)
and rejects missing classes before matching the remaining conditions.
[Fixed binding updates also reuse unchanged initial styles](https://git.waozi.xyz/ziran/ziran/commit/0ffce721c57dcaea03bd25c1843269a803875fc6).

An isolated Linux process CPU test alternated four batches per path, 500
searches each. The marker alternated between absent and last among 675
children. Per-node `css_match_scoped` took a median 56.68 µs per search,
compared with 4.29 µs for `css_match` on the enclosing `:has()` selector.
Every batch found 250 matches. This comparison covers the selector search
alone and uses the same compiled matcher for both paths.

### Repeat taps

Each cell shows median / p90 / maximum in milliseconds. Stages overlap.
The first presentation after swap estimates when a change could appear.
Only a frame with the changed cell can establish when it actually appeared.

| Stage | Baseline | Candidate |
| --- | ---: | ---: |
| Handler | 6.69 / 7.45 / 9.96 | 6.77 / 7.60 / 9.85 |
| Binding refresh | 12.22 / 15.37 / 30.96 | 4.53 / 7.44 / 8.54 |
| Layout | 6.90 / 7.90 / 13.62 | 8.18 / 9.33 / 10.89 |
| Dispatch | 30.44 / 32.49 / 60.94 | 24.99 / 27.28 / 28.97 |
| Input to swap | 56.82 / 59.86 / 99.36 | 50.69 / 55.66 / 60.64 |
| Swap to ready | 13.75 / 14.04 / 15.43 | 11.11 / 11.43 / 11.70 |
| Ready to next presentation | 11.49 / 15.37 / 18.00 | 9.80 / 20.31 / 24.78 |
| Input to next presentation | 80.72 / 87.37 / 117.12 | 72.93 / 81.66 / 96.75 |
| Save upper bound | 31.62 / 33.96 / 42.55 | 31.42 / 35.64 / 38.91 |

Across all 64 taps, dispatch used one targeted refresh, zero full rebuilds
and one layout pass on a 675-node tree. Layout entered 262 or 263 times
with 27 cache hits and one miss. The 1.28 ms median increase in layout
occurred with unchanged pass counts. Split measurement and placement next.

The earlier 107.94 ms repeat included 51.07 ms after swap. That delay did
not recur. The slowest baseline repeat here took 99.36 ms to swap, including
60.94 ms dispatch and 30.96 ms in bindings. Its remaining 17.75 ms came
after swap. The candidate's slowest repeat took 60.64 ms to swap and
36.11 ms after it. These delays have different causes.

### First taps

| Build and run | Receipt to dispatch | Dispatch | Input to next presentation |
| --- | ---: | ---: | ---: |
| Baseline 1 | 0.62 | 44.14 | 114.28 |
| Baseline 2 | 0.16 | 41.64 | 110.75 |
| Candidate 1 | 99.22 | 35.11 | 200.34 |
| Candidate 2 | 3.23 | 37.77 | 102.03 |

Both candidate first taps dispatched faster, but the first launch regressed
sharply before dispatch. The app received that event about 14 ms after input.
The log has no runtime work spans for the following 99.22 ms. The tree grew
from 381 nodes at tab dispatch to 675 by the first check-in on both builds.
Trace intervening runtime work and scheduling before assigning a cause.
Two launches per build cannot establish how often the stall occurs.

## Separating idle callbacks from check-in dispatch

A second 60-habit launch reproduced the long queue wait. The Moto received
finger-up at 957942545.75 ms on its monotonic clock, submitted a frame at
957942637.72 ms and began dispatch at 957942641.23 ms. The wait was 95.49 ms,
dispatch took 32.41 ms and the next presentation was 180.76–182.77 ms from
finger-up. The shell callback before dispatch reported 85 ms inside Practice
and a change requiring a refresh. These measurements identify the expensive
callback but do not attribute the entire wait to it.

A separate run instrumented calls inside Practice. Its cross-app award check
spent 143 ms counting Habits at startup. A later 80 ms Practice poll included
66 ms recomputing Habits totals and 7 ms in the Practice client. On this run
the expensive poll fell *after* dispatch. The first tap waited 2.58 ms and
reached the next presentation in 89.11–91.11 ms. A single good launch can
therefore mask the problem. Neither run measures the effect of the later
Habits edit replay change.

Practice now checks its document counter before rereading a successful
snapshot. After the change, steady Practice polls in the second trace took
0–4 ms. The first read, forced reads after writes and reads after changes
still run. Habits reuses its aggregates across empty session lists and
replays up to 32 contiguous single-day edits. A new history, changed session
content or broken edit sequence still requires a recount. In particular the
initial history scan remains synchronous.

The timing harness samples the blue cell fill after collecting the first
presentation timestamps, and again after undo. These captures check the
visible result. They do not identify which queued buffer first carried it.

### After replaying recent edits

[Tap samples](moto-habits-queue.csv) from one launch per size on the Moto,
three check/undo pairs, instrumented Android ARMv7 AOT with service probes
removed. Breeze `f3179cc2d`, Habits `c754d6884`, Practice `97899139f` and
the live SDK including `19e46e717`. The release manifest pins `89c745fdc`,
which lacks the last selective style-copy change. APK SHA-256 was
`dd390404e1fea927c110e771e0ddcc2653da7b44bbced98046f50de0327471c7`.

| Habits | First queue ms | First dispatch ms | First presentation upper ms | First durable upper ms | Median repeat dispatch ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60 | 0.84 | 37.39 | 94.71 | 56.42 | 25.07 |
| 200 | 2.08 | 40.86 | 102.40 | 72.69 | 31.95 |

Both histories passed visible fill and undo (2,085 and zero blue pixels),
process restart, failed write, unchanged history, retry and undo. The 60-row
upward fling waited 219.2 ms for dispatch even though the largest presentation
gap was only 17.75 ms. The 200-row upward fling had a 69.31 ms content gap
at frame 33 of 91. The downward fling's 277.18 ms gap occurred at frame 18
of 19, after a scrollbar fade. A final redraw after idle time is not evidence
of a 277 ms pause during motion. This run predates the list deadline fix.

### After waking for the list deadlines

[Second tap series](moto-habits-deadline.csv) using Habits `f5b580c16`
with two check/undo pairs per history on the same device. The APK SHA-256 was
`dc4632a73cec4452e87dc5c923fc7b93da050d2f88e25e610e91ae8f9061424f`.
Both runs used the live checkout and one launch per size. Concurrent SDK
changes and different tap counts prevent a controlled before/after claim.

| Habits | First queue ms | First dispatch ms | First presentation upper ms | First durable upper ms | Median repeat dispatch ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 60 | 1.40 | 35.09 | 93.54 | 60.05 | 26.19 |
| 200 | 1.14 | 43.14 | 110.00 | 119.95 | 36.63 |

Both histories passed visible fill and undo, restart, failed write, restored
history, retry and undo. The separate test package was removed.

| Habits | Gesture | Release queue ms | Release dispatch ms | Largest presentation interval ms |
| --- | --- | ---: | ---: | ---: |
| 60 | Swipe up | 1.02 | 2.60 | 380.91 (fade) |
| 60 | Swipe down | 4.08 | 3.56 | 381.23 (fade) |
| 60 | Fling up | 307.67 | 63.63 | 17.45 |
| 60 | Fling down | 5.03 | 4.14 | 398.21 (fade) |
| 200 | Swipe up | 1.57 | 1.09 | 363.80 (fade) |
| 200 | Swipe down | 152.34 | 69.11 | 17.72 |
| 200 | Fling up | 3.79 | 3.50 | 34.63 |
| 200 | Fling down | 5.97 | 3.89 | 398.29 (fade) |

The 200-habit downward fling also had a 242.44 ms interval before the last
content frame, after the fade. Scheduling the refill at its own deadline
does not bound its cost. `nativeFinger` receives the gesture before the
runtime queues `gesture.touch` in `ZxActivity`. Presentation intervals can
stay short while the release waits. These traces do not isolate the work
already running when the release arrived. Correlate the current process's
move, frame callback, tree, layout and collection spans with release receipt
before attributing those 307.67 ms to one operation.

### What blocked release dispatch during a reverse swipe

The offline ARMv7 AOT diagnostic APK had SHA-256
`b051cf5928489110db904d68e71764b7434f714260295f64cb24f239650f99b5`.
For this run `measure` used the usual 60 and 200 habit fixtures and gestures,
without the tap series. Each swipe collected input timing and temporary
monotonic spans from its own process. The probes surrounded `gesture.touch`,
`zx_ui_tree_refresh`, layout, motion, frame callbacks, pan frames and idle
collection. Each native span included the node count and runtime collection
round. These probes are absent from the following build.

On the 200-habit downward swipe the release arrived 219.18 ms after the
initial press event. Times below use the same monotonic origin, in ms.

| Work | Start | End | Duration |
| --- | ---: | ---: | ---: |
| First slow move | 71.63 | 394.58 | 322.95 |
| Tree inside that move | 83.33 | 368.51 | 285.17 |
| Layout | 372.35 | 389.06 | 16.71 |
| Next move | 395.32 | 501.56 | 106.24 |
| Tree inside that move | 405.25 | 475.82 | 70.57 |
| Layout | 479.67 | 495.91 | 16.24 |
| Release dispatch | 502.29 | 510.22 | 7.93 |

Both tree passes ended with 1,431 nodes and collection round 3. Together
they occupied about 220 ms of the 283.11 ms queue delay after receipt.
The 60-habit reverse swipe waited 52.26 ms during a 164.28 ms tree refresh
with 1,346 nodes. Neither reverse swipe had a presentation gap over 30 ms.
The exact reason for each invalidation is not encoded by these spans.
The earlier 307.67 ms upward fling was a different run and had no such probes.

### After deferring unchanged moves and reusing mounted scroll geometry

Ziran `1ba7d1ce9` keeps the deferred press through small unchanged moves.
The nested-list regression failed before the change on a two-pixel move
and passed afterwards. `4d4366092` allows a covered scroll to take a
layout pass without running the application tree again. The native wheel
fixture checks that both nested offsets commit in the same frame without
advancing the JSX generation. The full native scroll suite passed locally.

The fresh ARMv7 AOT timing APK had SHA-256
`c4d668034c4e3d4da916f358a4e6ed58365c06d37e441557034567ce0cf38b5f`.
The previous touch and layout probes were removed. This live checkout had
separate `ZX_SCROLL` tree timers, including total refreshes of at least
8 ms. Concurrent source changes, different probes and a single launch per
size make this a diagnostic comparison. It does not establish a speedup
percentage. Both runs used the disposable package, removed after testing.

| Habits | Gesture | Queue before release dispatch (ms) | Dispatch (ms) | Mid-motion content gaps over 50 ms |
| --- | --- | ---: | ---: | --- |
| 60 | Swipe up | 0.92 | 3.28 | None |
| 60 | Swipe down | 5.06 | 4.67 | None |
| 60 | Fling up | 23.20 | 3.20 | None |
| 60 | Fling down | 5.45 | 4.40 | None |
| 200 | Swipe up | 0.62 | 2.96 | None |
| 200 | Swipe down | 4.39 | 4.99 | None |
| 200 | Fling up | 70.52 | 68.00 | 121.25 and 69.26 ms |
| 200 | Fling down | 4.10 | 4.60 | None before the fade |

Neither reverse swipe logged a tree refresh over the threshold during
dispatch. Neither did the slow 200-habit fling release. The first two long
refreshes in that fling started 376.94 and 643.61 ms after release receipt.
They lasted 210.79 and 170.32 ms with 194.73 and 160.36 ms inside `build`.
The two late content frames were 22 and 30 of 75. Their draw and swap times
were 12.66 and 11.83 ms. Frame spacing alone cannot attribute the earlier
input wait to those later refills. The downward fling had a 242.46 ms gap
before its final content redraw after the scrollbar fade, excluded above.

## Reusing styles as rows change slots

Ziran `d27d24231` allows retained rows to move between slots when the
initial CSS identity still matches. In the same Linux sliding-window
fixture, 128 moves and theme updates required 17,400 style computations
before and 9,000 after. Both matched the 177,100-computation fresh render.

On the Moto e6 play, `moto-habits.py` ran one cold launch per size with
730 days of offline history and two check/undo pairs. The current-tree
ARMv7 AOT `2.3.6-timing` build used input and frame timers. Its APK SHA-256
was `1fbbf93c6466e376e48a509c57aa4fc5d83a1d8a02f7da492ac417b05ecbf28a`
and image SHA-256 was `a20b461c9456e4d05d32ce79e4842d5919e681b22249e0d1a2dc1fd14daa2cf6`.
This run predates scroll-box reuse for targeted updates.

| Habits | Tab shown to first tap (ms) | First queue (ms) | First dispatch (ms) | Median of three repeat dispatches (ms) | First swap (ms) | First presentation (ms) | First durable upper bound (ms) |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: |
| 60 | 985.55–987.56 | 0.40 | 38.99 | 25.53 | 65.33–67.34 | 103.50–105.51 | 87.98 |
| 200 | 955.63–957.64 | 2.24 | 45.96 | 36.33 | 72.35–74.35 | 116.12–118.12 | 98.35 |

Both first taps missed the 100 ms display target. Finger lift preceded
receipt by about 15 and 12 ms respectively. The matched swap preceded
presentation by 38.17 and 43.77 ms. The save overlapped display work.
Each check filled 2,085 sampled pixels and each final undo left zero.
Process restart, failed-write rollback and a successful control edit
passed at both sizes. The disposable package was removed.

| Habits | Swipe up | Swipe down | Fling up | Fling down |
| --- | --- | --- | --- | --- |
| 60 | 0.26 / 2.05 | 6.59 / 1.41 | 8.09 / 1.55 | 4.80 / 4.35 |
| 200 | 0.25 / 2.13 | 4.13 / 3.57 | 3.09 / 3.76 | 5.66 / 4.09 |

Values are release queue / dispatch in ms. No mid-motion content gap
exceeded 50 ms in these eight gestures. The 200-habit downward fling had
a 242.50 ms gap before its final redraw after the scrollbar fade. The
200-habit upward fling presented 94 frames. Its previous two stalls did
not recur in this sample. Different probes, prior taps and a single run
prevent attributing that difference to style reuse alone.

## Scroll-box reuse and GPU buffer history

On the Moto e6 play the first build included Ziran `7bb0b808f`. Targeted
edits now check scroll membership while validating the affected nodes.
The Linux binding test skipped full scroll synchronization on 189 repeated
updates and verified that an external sibling loses its scroll box when a
`:has()` rule stops matching.

The next build also included `04da2cb6b` and `3ce0b371c`. The renderer
skips matching ends of the paint list before sorting. An identical scene
leaves the back buffer alone. Only a real draw advances its repair history.
The Mesa test failed before the fixes on both the unnecessary sort and a
lost repair when a two-frame-old buffer returned. It passed afterwards,
including pixel comparisons with forced full rendering.

Both current-tree ARMv7 AOT builds used the disposable `2.3.6-timing` APK.
Each used a single launch per size, 730 days of synthetic offline data and
two pairs of checks and undos. These are diagnostics. The portable image
also changed, so the time differences cannot isolate the renderer changes.

| Build | APK SHA-256 | Image SHA-256 |
| --- | --- | --- |
| Scroll boxes | `3579bbc70ca7e86e7bfdc32820d90d0d7b710008547e9ae11a06a021322c264b` | `a20b461c9456e4d05d32ce79e4842d5919e681b22249e0d1a2dc1fd14daa2cf6` |
| Plus GPU changes | `a5835cfdfa3bd87815396fb6cd96dc7d351e3e48acadb9b46dbe9eb88de38db4` | `216a262475c9ab3a4e012cd00d351f2b33493dd4b8822747674612bed17f272e` |

Times are milliseconds. Repeat dispatch is the median of the next three
taps. Presentation is the first SurfaceFlinger timestamp following the
input swap. A queued buffer can precede the actual checkmark. The separate
pixel checks verify the resulting cell state.

| Build | Habits | First queue | First dispatch | Repeat dispatch | First swap to ready | First presentation | First durable upper bound |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Scroll boxes | 60 | 1.20 | 36.63 | 26.87 | 25.83 | 100.33–102.34 | 69.86 |
| Scroll boxes | 200 | 0.95 | 50.60 | 31.59 | 25.70 | 112.28–114.29 | 139.55 |
| Plus GPU changes | 60 | 1.61 | 35.97 | 23.16 | 25.95 | 88.13–90.14 | 65.38 |
| Plus GPU changes | 200 | 0.27 | 45.09 | 31.81 | 25.68 | 97.38–99.39 | 77.86 |

The earlier frame log covered two 60-habit taps and all four 200-habit
taps. Each of those six swaps was followed by two empty swaps within
120 ms. The remaining two taps had no matching frame log. On the later
build all eight taps had one content swap and no other swaps in that
window. The first checks filled 2,085 sampled pixels and the final undos
left zero. The first taps came 949–951 and 940–942 ms after tab display.

Removing duplicate swaps did not remove the first-tap wait for surface
readiness. It remained about 26 ms at both sizes, versus 11.63 and 11.39 ms
on median repeats. At 200 habits the first and repeat damage rectangles
were the same size. The time from readiness to the next presentation
varied. Neither the readiness wait nor the dispatch overrun is explained
by the empty swaps that followed. First tab dispatch also took 290.25 and
531.62 ms, separate from these tap measurements.

The earlier 200-habit upward fling had a 52.01 ms content interval at
frame 34 of 93. The later run had no mid-motion content gap above 50 ms
in eight gestures, including the 98-frame upward fling. The downward
fling still ended with a 259.85 ms interval before the last redraw after
the fade. Process restart, rollback and retry passed at both sizes on
both builds. Both disposable installations were removed. These samples
are insufficient for a release percentile or a sustained frame-rate claim.

### Separating history size from visible work

One offline Moto e6 play launch per size, two check/undo pairs per launch,
730 days, ARMv7 AOT. The diagnostic APK was
`4728b9eac47f7cdc60388f1f8d37e2cba3b951601ea041e1196e8b5ad8071509` and
its image was `431e161cfc41fa58f8275a01a8d6ddd6943ec676e6fa88fa24b198372474ec0d`.
Temporary monotonic timers covered handler execution, the three binding
updates, pointer restyle, layout and array operations. Logging adds overhead.
The handler includes the array operations. The view includes restyle and
layout. Those nested spans must not be added to the enclosing totals.

| Habits | Tap | Handler ms | Slice ms | Growth ms | Bind ms | View ms | Restyle ms | Layout ms | Dispatch ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | First | 10.61 | 0.46 | 0.24 | 9.83 | 14.00 | 4.36 | 7.14 | 34.60 |
| 60 | Repeat median | 7.20 | 0.53 | — | 7.16 | 13.92 | 0.62 | 9.63 | 28.76 |
| 200 | First | 18.72 | 0.94 | 0.96 | 8.82 | 14.50 | 4.39 | 7.67 | 42.20 |
| 200 | Repeat median | 15.22 | 1.60 | — | 5.71 | 11.20 | 0.57 | 7.69 | 30.44 |

All eight taps refreshed mounts of 3, 7 and 4 nodes, rematched 14 structural
candidates and retained the same scroll boxes. Both scenes contained 675
nodes. That is the population available to layout, not a count of rebuilt
nodes. The first save wrote 33,414 or 109,635 bytes. Even a one-day delta
included every habit definition. Copying and growing the 87,833-row array
took 1.89 ms in total. The first handler grew by 8.11 ms between sizes.
The 200-habit upward fling also had an 86.60 ms content gap at frame 33 of
89. Both restart and failed-write rollback checks passed.

[Habits encoding measurements](https://git.waozi.xyz/waozi/habits/commit/c6925d5d648e167eda7b0e06f8f5db974df5f667)
compare the unchanged wire format across 60 and 200 habit definitions while
holding day count constant. The store reuses verified escaped fields during
first and subsequent saves. [Ziran pointer matching](https://git.waozi.xyz/ziran/ziran/commit/eb0af69cbe1fc827ea19fdba468d9703e5bc9669)
limits relative selector work to possible targets. A separate carousel
regression test verified that hovering the input restyles its sibling without
recomputing slide styles. The Moto probes do not isolate that CSS rule.

### After verified field reuse and selective pointer matching

The new timing build removed the temporary phase probes. The debug APK
was `41cb0ee43e7771cc06cbaae2b8ce01250153931867499260637d1382736661ac` and
the portable image was `ca15239ddbac7d5d292bc9b2f582a5022e75219c207ca9dfa33abfe8174b3e07`.
The checkout also had concurrent app and SDK changes. This is one launch per
size, so the differences cannot be attributed to a single patch. All values
are milliseconds. Repeat dispatch is the median of the next three toggles.

| Habits | Tab dispatch | Tab display to tap | First dispatch | Repeat dispatch | First presentation estimate | First durable upper bound |
| ---: | ---: | --- | ---: | ---: | --- | ---: |
| 60 | 276.43 | 967.15–969.16 | 36.06 | 24.07 | 104.55–106.56 | 59.32 |
| 200 | 444.01 | 934.89–936.90 | 37.52 | 27.27 | 102.22–104.23 | 140.07 |

The 60-habit estimate rose by 15.86 ms. Of that, 11.66 ms was between
surface readiness and presentation (5.66 to 17.32 ms). The other changes
were 2 ms before receipt, 0.62 ms in the queue, 1.46 ms in dispatch and
about 0.12 ms from dispatch completion to readiness. First swap to ready
remained 25.97 and 25.73 ms, versus median repeats of 11.77 and 11.95 ms.
These timestamps do not identify the GPU operation responsible. A second
queued buffer can also affect which presentation is observed.

Each tap had exactly one content swap within 120 ms. Both first cells
filled 2,085 sampled pixels and returned to zero on the last undo. Both
first writes had exactly the same lengths as in the instrumented build.
Restart, rollback and retry passed on both histories. No content interval
above 50 ms appeared during motion in eight gestures. The 200-habit
downward fling had a 242.46 ms gap before its final content redraw at
frame 19 of 20 after the scrollbar fade. This remains unresolved. Neither
the 30 ms first-dispatch target nor the one-frame repeat target was met.

### First tap after navigation and actual buffer repair

One offline launch per size on Moto e6 play, 730 days, two check/undo pairs.
The battery sensor read 31.0 °C during setup. The debug timing APK was
`3abf55a734f5ed3a85e059738649e50a7ff01d17c2f30dadb185d91243c9ae5b` and its
image was `3e660b112576d84e78ecba58e6a4dbb2fdc64feb079f0c76885a995ed551ec4d`.
Ziran included moving-row reuse `58a98eed5`, pointer indexing `89a1e29cb`
and repair tracing `87859f1b2`. Breeze used `64ef4e28a`. Other source
changes and presentation timing prevent attributing the deltas to one patch.
Times are milliseconds. Repeat dispatch is the median of three toggles.

| Habits | Tab dispatch | Tab display to tap | First dispatch | Repeat dispatch | First presentation estimate | First durable upper bound |
| ---: | ---: | --- | ---: | ---: | --- | ---: |
| 60 | 291.65 | 949.67–951.68 | 35.15 | 25.08 | 87.41–89.42 | 57.33 |
| 200 | 443.09 | 950.02–952.03 | 39.14 | 24.67 | 104.38–106.39 | 139.51 |

| First tap | Input to receipt, lower bound | Queue | Dispatch end to submit | Submit to swap start | Swap | Swap end to ready | Ready to presentation |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 11.00 | 0.21 | 7.14 | 3.63 | 2.59 | 25.63 | 2.07 |
| 200 | 12.00 | 0.86 | 6.84 | 3.33 | 2.17 | 25.67 | 14.37 |

The first content swap at each size reported a 530 × 775 change. Both
back buffers were three swaps old. The renderer combined the change with
the two intervening swaps and repaired 720 × 1,423 pixels, 2.49 times the
visible damage area. Repeats also had age three, but repaired only 530 or
555 × 775 pixels. Median swap-to-ready fell to 9.63 and 11.75 ms. The
scissor describes the repair extent, not the cost of any one GPU command.
Discarding history would leave stale pixels in older buffers.

Of the 16.97 ms difference between first presentation estimates, 12.30 ms
came after readiness. SurfaceFlinger may present an older queued frame
first. Each tap produced one content swap in 120 ms. Both first cells
filled 2,085 sampled pixels and both final undos returned to zero.
Compared with the preceding run, repeat dispatch rose 1.01 ms at 60 and
fell 2.60 ms at 200. Neither size met the 30 ms first dispatch or 16.67 ms
repeat goal. These samples cannot establish a sustained speedup.

Restart, failed-write rollback and retry passed at both sizes. The battery
sensor still read 31.0 °C after removal. Four gestures at 60 had no content
gap above 50 ms. The upward fling at 200 had a 51.96 ms presentation gap
at frame 33 of 93. Capture 314 reached its last mounted offset, 3,237,
after 3,171 and 3,232. The next swap came 69.01 ms later at 3,600 on
capture 325. Of those 69.01 ms, 60.89 elapsed before the next draw began.
The old window ran out of rows before its replacement arrived. The reverse
fling also had a 277.19 ms terminal gap after the fade. Its final draw and
swap took 6.89 ms. No glide was active on that frame.

### Refilling earlier without preserving the lead

Habits `b39c6de` requested the first replacement half a screen earlier. The
APK was `61099dfbe4ccaae5389c79c153a87a5d189e91d0bd2229a2b3178b818b8b928c`
with image `9ca4550d1a21aee023fe4876fe7c0a3bd06eb9337bcd456df53eafa815733d5d`.
Breeze `5200b128b` checks consecutive glide swaps at a mounted limit and
beyond it on a new capture. Replaying the previous 200-habit trace found
waits before drawing of 60.89 and 36.54 ms at 3,237 and 3,957 respectively.

The early request reduced the first wait to 13.56 ms, but the new window
ended at 3,657. It had only 199 pixels left when first shown at 3,458. The
second wait rose to 109.29 ms, with a 121.22 ms presentation gap. The
reverse fling had a 155.93 ms content gap and a final 433.02 ms interval
after fading. All four gestures at 60 stayed within their mounted ranges
with no content gap over 50 ms. A request deadline alone is insufficient.

| Habits | First dispatch | Median repeat | First presentation estimate | First durable upper bound |
| ---: | ---: | ---: | --- | ---: |
| 60 | 35.70 | 23.14 | 97.06–99.07 | 101.39 |
| 200 | 36.88 | 25.61 | 104.62–106.63 | 108.07 |

Both histories passed check, undo, reopen, failed-write rollback and retry.
The first swap still repaired 720 × 1,423 pixels at both sizes.

### Preserving the next window during a fast glide

Habits `7b20b1a` kept up to three screens of forward coverage within the
existing idle row budget. One 200-habit launch used APK
`1d96e503c2e68d5224d7c6c6e609fb3ad42c31ce57bc0d352f468e3f010cdd89`
and image `78768170831ae0358f4dd6195bf4e595ada2055e180115db1ebc895391a4e631`.
The two upward handoffs at 3,237 and 4,017 took 17.14 and 17.28 ms between
swaps, including 3.50 and 3.55 ms before drawing. No upward presentation
gap exceeded 50 ms. The reverse release took 199.47 ms of dispatch in a
225.32 ms content gap. Its draw and swap took just 5.79 ms. A centered
window was requesting more rows even with a screen still available. The
last content interval after the fade was 502.12 ms. First dispatch was
38.00 ms, median repeat 26.48 ms, first presentation 96.82–98.82 ms and
first durable upper bound 63.00 ms. Restart, rollback and retry passed.

### Keeping a centered window on reversal

Habits `71461c9` retains the single-screen trigger in a centered idle
window. The earlier trigger applies when leaving an edge or continuing a
fast refill. The list test covers a 720-pixel reversal before a 960-pixel
handoff and consecutive forward replacements without exceeding idle capacity.
One launch per size used APK
`97c27804193c87c8ad9c4e7aad27f83a649b7c2ccd06ed8fb0a1ab1ea34c2c80`
with image `6bdaa163a119e9d7b4c697350a6b7c987a204afad100e0bf3395e23e2d405a8d`.

| Habits | First dispatch | Median repeat | First presentation estimate | First durable upper bound | Reverse fling release |
| ---: | ---: | ---: | --- | ---: | ---: |
| 60 | 33.84 | 22.56 | 89.65–91.66 | 128.76 | 3.32 |
| 200 | 36.42 | 27.65 | 102.81–104.81 | 92.98 | 3.48 |

No content gap above 50 ms appeared during motion in eight gestures. At
200 the upward fling reached the mounted limits twice. Swaps were 25.10
and 52.99 ms apart, including 15.08 and 43.37 ms before drawing. The
longest presentation interval on that gesture was 34.62 ms. The reverse
release took 3.48 ms versus 199.47 in the preceding trial. The 242.48 ms
interval before the final content frame followed the fade. Glide was off
and that draw and swap took 5.33 ms. A delayed redraw remains to explain.

Both histories passed undo, restart, failed-write recovery and retry. The
first repair still covered 720 × 1,423 pixels at both sizes. Neither UI
dispatch target was met. The 200-habit first presentation estimate still
exceeded 100 ms. The small sample and intervening source changes preclude
claims about sustained performance or the effect of any individual change.

## Separating hidden rows from slow input on Moto e6 play

The GPU test changed two rows on opposite sides of a fixed viewport. The
old damage calculation combined their unclipped bounds and submitted a
frame. [Clipping before comparison](https://git.waozi.xyz/ziran/ziran/commit/ab8f0f49eb5beaf3bf00720e6ea9a4dd11aa145f)
skips that frame. A row entering or leaving the clip damages at most 14
of 128 scanlines in this test. Partial and full redraw pixels agree.

The first timing build used APK `919489c2ff849937b6a250316b5bc4f70a7da0406c5b19a126ed1a60c7273e35`
and image `5d101f6fed994b83676888b403108c439cb49529302562ded879caef296259ab`.
Each size had one cold launch, four taps on the same day and four gestures.
All times below are milliseconds. Repeat dispatch is the median of three.

| Habits | First dispatch | Repeat dispatch | First presentation estimate | First durable upper bound | First swap return to ready |
| ---: | ---: | ---: | --- | ---: | ---: |
| 60 | 36.51 | 24.11 | 106.50–108.51 | 88.35 | 26.01 |
| 200 | 38.55 | 26.80 | 102.38–104.39 | 76.60 | 26.16 |

The first edit changed 530 × 775 pixels. Both age-three buffers still needed
720 × 1,392 pixels repaired after switching tabs. The repeat median from
swap return to ready was 9.09 at 60 and 11.69 at 200. SurfaceFlinger times
estimate the next presentation and cannot identify which buffer was shown.
The first frame remained slow even though the renderer spent only 3.08 and
2.85 between submission and the swap call. Storage overlaps display work.

The 200-habit downward drag had 97.42 of queue wait and 89.77 of release
handling. During that interval, capture 171 kept gliding from offset 636 to
339 in 11 swaps. Capture 185 took over at 315. The largest presentation
interval for that gesture was 17.60. A smooth glide can hide a slow handler.
The upward fling waited 26.61 and 20.37 before drawing past mounted limits.

All five gaps above 50 ended in a strip ten pixels wide. At 200, the last
reverse-fling swap followed a 225.14 gap. Neither motion nor a fade was
active. The strip matched the earlier thumb at (661, 711), size 10 × 56.
Drawing took 1.58 and swapping took 2.53. The pixel test independently
reproduced a redundant frame when removing a transparent thumb. Both sizes
passed check, undo, process restart, failed-write recovery and retry.

### Fade uploads and idle removal

[Partial vertex uploads](https://git.waozi.xyz/ziran/ziran/commit/874f975ee7b3eee0e1a90e5cd3053be9fc9da869)
require the exact preceding GPU buffer. In the 60-row test, each of 16
fade frames sends six vertices (432 bytes) instead of at least 366 (26,352
bytes). A skipped update still triggers a full upload. [Omitting fully faded
thumbs](https://git.waozi.xyz/ziran/ziran/commit/7db78746a1cb4021e356a5c3c5d690f5fd26376e)
then removes the idle swap in the regression test.

Both runs used image `c87b3956270a77e6cfad213f38fd755fd532d83464744ed9aa704525798a43de`.
The intermediate APK was `508a56065b795b227cf5e29c72b60da409d0e41974c00f017bea237b6597afd3`.
The final APK was `72860b981cbbba3862de18f009026cc8bac9c517021cbb14431145903aa6e527`.
Both were checked against the installed APK. The intermediate 200-habit
report read the final build path after replacement. Its installed digest
above supersedes that label. The harness now verifies the installed digest
and retains both hashes for the whole run.

| Build | Habits | First dispatch | Repeat dispatch | First presentation estimate | First durable upper bound |
| --- | ---: | ---: | ---: | --- | ---: |
| Partial uploads | 60 | 33.71 | 27.01 | 99.84–101.84 | 107.88 |
| Partial uploads | 200 | 56.48 | 28.59 | 147.50–149.51 | 174.07 |
| With idle removal | 60 | 35.83 | 24.06 | 101.53–103.54 | 55.84 |
| With idle removal | 200 | 35.90 | 27.64 | 94.67–96.68 | 86.80 |

In the intermediate 200-habit trial, the upward fling crossed a mounted
limit after 48.10 before drawing and one presentation gap reached 51.95.
The reverse fling still had a 259.71 gap ending in a thumb repaint after
fading stopped. A CPU frequency limit sampled during that trial varied
between 1.085 and 2.001 GHz. These samples cannot establish the frequency
at the instant of a tap or isolate a change in end-to-end performance.

The final 60-habit first tap took 25.64 from swap return to surface ready
and another 14.17 to the estimated presentation. At 200 those times were
26.95 and 7.96. The latter wait accounts for most of the difference despite
similar dispatch times. Both first taps required age-three buffer repairs
of 720 × 1,392. The 60-habit downward swipe queued for 86.22 before 3.49
of handling. Five swaps advanced the list during that interval.

At 200 the downward swipe queued for 67.87 and took 97.67 to handle.
Nine swaps advanced the list from offset 647 to 397 during that time. The
longest presentation interval was 17.52. The upward fling crossed both
mounted limits with pre-draw waits of 14.29 and 17.16. Its longest
presentation interval was 17.82. The reverse fling ended on capture 448
with the fade. The extra post-fade thumb swap did not recur. All four
intervals above 50 across the eight gestures ended with a ten-pixel-wide
fade strip and no active glide. These are individual observations. The UI
thread still missed the 30 ms first dispatch and 16.67 ms repeat targets.

The final trial passed check, undo, process restart, failed-write recovery
and retry at both sizes. The disposable verification package was removed.

### Rows becoming active again during a touch drag

Two Moto e6 play runs used the 200-habit, 730-day fixture and the same
`9581a7dfa64da0e8173bbb733e2a0c3e58570ca5de51a506647900b0a20f543d` image.
The APKs with temporary monotonic timing probes had SHA-256 values
`5710d4e4286dc4f0dc3d356f90020dfc5b7ee68193a5f40b63653e9824cb9400`
before and `15075a2ed140fc1acdf2661c857629bd0fe3ca8dc656d731cc29ada1400fd41a`
after [the drag fix](https://git.waozi.xyz/ziran/ziran/commit/45eacfe209aa4d4f00ccf9a4f0e2c7937604a99e).
Both ran the same four taps followed by an up swipe and a reverse swipe at
x 582 from y 500 to 1,200 over 200 ms. The reverse swipe ended at offset
646 in both trials. The mounted range covered offsets 0 through 3,237.

| Reverse swipe | First pan ms | Second pan ms | Pan calls | Total pan ms | Layout passes during drag | Release queue / dispatch ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 59.43 | 53.98 | 7 | 126.41 | 4 | 2.36 / 2.77 |
| After | 30.38 | 2.44 | 10 | 54.58 | 1 | 4.49 / 1.12 |

Totals sum rounded native pan spans. They exclude time between samples.
Android coalesced moves differently. Neither reverse swipe had a presentation
interval over 30 ms. The difference was in UI thread work during motion.
The long release delays from the previous trial did not recur in the control,
so this comparison cannot establish a reduction in those delays.

Both slow moves in the control called the app's scroll handler, which
requested no refill. Each move ran layout, pointer restyling and layout
again on the 1,431-node scene. Retained scrolling cleared the touch target,
then layout hit-tested the moving rows and restored hover and active state.
The native windowed-list regression reproduced the state change. After the
fix the first move spent 16.8 ms in one layout. The other nine moves each
took at most 3.31 ms. The regression also covers a tree refresh in either
direction and [the gap between pan end and pointer-up](https://git.waozi.xyz/ziran/ziran/commit/8cb19fd0f3e2b208fec78c9dc211a52960f94e99).

The first check-in in the control spent 27.2 ms before the binding view
update started, including the queue wait. Restyle took about 4.1 ms and
layout 8.9 ms. The next animation frames ran additional layout passes of
roughly 5–6 ms each. This is a separate cost from the drag regression.

### Both touch fixes on Moto without the temporary probes

The offline ARMv7 AOT timing APK had SHA-256
`f3759c2ee45486f7625d74eab28e98f5c7956a866ef06186390d088f5193e09d`.
It used the same image as the paired trials. The harness verified the
installed APK. Each size had one launch, a first check-in, three more taps,
four gestures, a restart and a failed-write recovery and retry. Times are ms.

| Habits | Tab dispatch | First dispatch | Repeat dispatch median | First presentation estimate | First durable file upper bound | Reverse swipe queue / dispatch |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 293.79 | 32.47 | 24.37 | 96.19–98.19 | 118.62 | 4.36 / 2.86 |
| 200 | 443.82 | 37.80 | 26.50 | 91.89–93.90 | 104.38 | 4.73 / 3.62 |

Both first taps added 2,085 fill pixels and both final undos left zero.
Restart, rollback and retry passed. Both sizes missed the 30 ms first and
16.67 ms repeat dispatch goals. At 60 the first swap returned at 56.99–58.99
and at 200 it returned at 64.93–66.93. The longer wait after swap at 60
reversed the ordering of the two display estimates.

Five content intervals exceeded 30 ms across eight gestures. Only one
exceeded 50 ms. Frame 44 of the 200-habit upward fling had a 51.81 ms gap
while gliding, with 2.04 ms draw and 11.64 ms swap. At the preceding mounted
limit of 4,017, the interval to offset 4,228 included 54.80 ms before draw
on the next capture. The two intervals overlap and cannot be added.
The four other gaps above 50 ms ended in a scrollbar fade without a glide.

The earlier diagnostic traces also separate tab entry from check-in. In
both 200-habit launches the first tree refresh went from 139 nodes to 381
and the next one ended at 381 again within the same dispatch. Those two
refreshes took 425.13 and 118.02 ms in the control and 339.26 and 77.37 ms
with the drag fix. A later callback expanded the scene to 675 nodes. Equal
counts alone do not establish that the second pass can be skipped. The
probes did not distinguish the individual causes of layout invalidation.

### Measure columns before constructing rows and reuse scroll geometry

[Habits](https://git.waozi.xyz/waozi/habits/commit/48660361907c8c3507e88a51bd0841d30b02d2fd)
now mounts the width probes first. A missing width schedules the normal
layout settlement before presentation. Only the measured pass builds the
header and virtual rows. A remembered width remains usable on remount and
layout still validates it. This removes provisional row construction while
preserving the measurement pass. [Ziran](https://git.waozi.xyz/ziran/ziran/commit/2922c3e080a498d48923c293f0547d93c34fc156)
reads untransformed positions directly during retained scrolling and keeps
parent-relative offsets. The native regression compares cached boxes and
scroll details with a fresh measurement, including an inverted list.

The Moto ran the offline ARMv7 AOT timing APK with SHA-256
`e6364cf23615c0662df490aaaf8195e66b487c8da5dc941b3f65e44e6d8e7bca`
and image `56d1420787fee9521acf854291e01b9383173b23a4ecc9d03059d08405e87b72`.
Each row represents one launch with four check-in or undo taps in ms.
The comparison uses the preceding two-size run. The builds changed together
and runs were not interleaved, so individual effects remain unisolated.

| Habits | Previous tab dispatch | Tab dispatch | First dispatch | Repeat dispatch median | First presentation estimate | First durable file upper bound |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 293.79 | 205.51 | 34.40 | 24.89 | 98.96–100.97 | 73.80 |
| 200 | 443.82 | 371.21 | 38.34 | 29.62 | 103.23–105.24 | 90.27 |

Tab dispatch fell by 30% and 16% respectively. The tap figures did not
improve. The 60-habit presentation interval straddles 100 ms and the 200
interval exceeds it. Both checkmarks filled 2,085 pixels and both undos
returned to zero. Reopen, failed-write rollback and retry passed.

The 60-habit trial had three content intervals over 30 ms, the 200-habit
trial none. The five intervals over 50 ms across all eight gestures ended
with a scrollbar fade. No mounted-limit crossing was recorded by the
harness, so this run cannot rule out the previous refill delay. Reverse
swipes waited 3.43 and 3.25 ms and took 2.33 and 2.15 ms to dispatch.

### First check-in style and layout costs on the Moto e6 play

Temporary timers on the ARMv7 AOT build counted work in a 60-habit
fixture. The first release refreshed three mounts in a 675-node tree.
The table shows milliseconds. CSS time is part of build time.

| Mount | Nodes | Build | CSS | Finish |
| --- | ---: | ---: | ---: | ---: |
| Day | 3 | 2.69 | 1.98 | 0.04 |
| Shop balance | 7 | 2.89 | 2.23 | 0.05 |
| Totals | 4 | 1.90 | 1.46 | 0.03 |

The linked selector pass made another 14 style calls in 1.22 ms.
The subsequent restyle stage took 3.99 ms, motion 0.88 ms and layout
7.25 ms. Layout restored 513 nodes in 0.31 ms and missed one retained
region. The next nine layout passes took 5.13–5.97 ms apiece with one
miss each. These are later frames. Adding them to release dispatch would
overstate the cost of the tap. The trace did not identify which region
missed or measure the cost of individual CSS selectors.

Ziran now [reuses an unchanged initial style on the first binding edit](https://git.waozi.xyz/ziran/ziran/commit/32d342ad9fbbcff1f0fa3d80e4c5c61453a97f97)
and [rules out impossible relational searches using document names](https://git.waozi.xyz/ziran/ziran/commit/5b6b494b57cc2dc25db8023eb5fe4d3565dec9de).
The native fixture failed the first-edit style count before the change.
Afterwards 240 partial edits matched full rebuilds, including the addition
and removal of a class used by an ancestor's `:has()` rule.

The verification APK without the temporary probes had SHA-256
`9ab620e16cd85e8d9a415feea477d7c81649a15500ca7b7ede05543fdaedc484`.
Its portable image and the diagnostic build's image both had SHA-256
`887c53303452600735ff342cd0bc3772787507987df81b28aafbbec4ade41f8e`.
Each trial had a fresh launch and four toggles. Repeat is the median
of the last three dispatches. Presentation estimates include input clock
uncertainty and can refer to a queued frame.

| Habits | Tab queue | Tab dispatch | Tab presentation | First dispatch | Repeat | First presentation | First durable upper bound |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 2.45 | 279.26 | 396.36–398.37 | 32.72 | 20.51 | 95.17–97.18 | 95.78 |
| 200 | 54.72 | 365.39 | 534.87–536.88 | 30.87 | 25.66 | 97.10–99.11 | 121.83 |
| 60 again | 82.79 | 216.04 | 411.91–413.91 | 30.46 | 21.31 | 90.94–92.95 | 148.99 |

The same APK varied by 63 ms in 60-habit tab dispatch. Queue plus dispatch
was 281.71 and 298.83 ms. The second launch showed the tab later despite
the shorter dispatch. Both tab dispatch values exceeded the preceding
205.51 ms result. The earlier run used a different image, so the differences
cannot isolate a renderer effect. All three first taps missed 30 ms and
all repeat medians missed 16.67 ms. The first swap in each run repaired
720 × 1,392 pixels on a buffer three swaps old. The wait from swap return
to readiness was 25.97, 26.24 and 26.06 ms. No second content swap was
recorded within 120 ms of any first check-in.

The three runs recorded one, two and two content intervals over 30 ms
respectively across twelve gestures. All six intervals over 50 ms ended
with a scrollbar fade. Every first checkmark filled 2,085 pixels and every
final undo returned to zero.
Reopen, failed-write rollback and retry passed on every run. The harness
removed the temporary package after testing.

## Isolating repeated layout after a check-in

On the Moto e6 play, two instrumented ARMv7 AOT builds loaded the same
Breeze image `887c53303452600735ff342cd0bc3772787507987df81b28aafbbec4ade41f8e`.
Each ran four alternating taps on the first day of a 60-habit fixture.
Temporary probes recorded motion samples, frame requests and retained layout
misses. The first build recorded 7, 8, 6 and 8 foreground changes after
those taps. Each invalidated the same 19-node region starting at node 63
in the 675-node tree. Only node 70 changed. This button has no label and
the day dot inside it sets its own color. The visible checkmark changed
on the initial edit.

With Ziran `ce1694b1b` and `98bcd2536`, the probe recorded four dormant
transitions and zero subsequent motion changes. The button still keeps
its timeline in case the child starts inheriting color. Checkmark fill
went from 2,085 pixels to zero on both builds. The 29 avoided samples
were spread across four animations after dispatch. They do not represent
time saved inside the tap handler.

In the second diagnostic run the first release spent 63.50 ms waiting for
dispatch versus 1.13 ms previously. Dispatch itself took 28.03 vs 29.21 ms
and surface readiness followed swap return by 26.02 vs 26.05 ms. The
presentation estimate rose from 94–96 to 154–156 ms. The trace separates
queue delay from rendering but does not identify the preceding task.

### Moto timing after removing the temporary probes

Breeze `efd636a3c`, Ziran `98bcd2536`, same image as above. The harness
verified the installed APK SHA-256 against
`1620888501721976fa07da804c7f74efa3a813de82e3a51aa1967c6fda47cfd0`.
One launch per size, four toggles per launch. All times below are ms.

| Habits | Tab queue | Tab dispatch | First release queue | First dispatch | Repeat median | First presentation estimate |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 71.72 | 218.33 | 0.79 | 29.00 | 20.55 | 92.96–94.96 |
| 200 | 0.49 | 378.83 | 2.02 | 35.32 | 25.82 | 95.54–97.55 |

Only the 60-habit first dispatch met 30 ms. Neither repeat median met
16.67 ms. Both first swaps repaired 720 × 1,392 pixels on a buffer three
swaps old. Surface readiness followed swap return by 25.97 and 25.58 ms.
The presentation estimates use the first reported presentation after swap,
which can include a queued frame. Both first checkmarks filled 2,085 pixels
and the last undo cleared the fill. These single runs show no consistent
reduction in first visible latency from removing the later animation work.

Across four gestures per size, one content interval exceeded 30 ms at
60 habits and two did at 200. Four longer gaps ended in scrollbar fades.
The 200-habit upward fling had one 52.07 ms content interval. At the
mounted edge, offset 4,017 on capture 285 to 4,224 on capture 299 took
49.21 ms between swaps, including 42.13 ms before drawing began. A later
swap at 4,273 in capture 299 took 2.06 ms to draw and 3.79 ms to swap.
These timings overlap the presentation interval and cannot be summed.
The trace identifies a delay before drawing across a refill boundary.
It does not separate the cost of building rows from scheduling or capture.
Both sizes passed reopen, failed-write rollback and retry checks.

## Measuring work inside a moving list

On Moto e6 play, Habits `862bf8c00` moved the refill trigger half a screen
sooner and added that same distance to the replacement window within the
existing idle limit. Ziran `cc2f48b55` restored one evaluation per getter
per element on a full build. Check-ins use a separate binding path.

One offline ARMv7 AOT run used two check/undo pairs per size. The installed
APK SHA-256 was `3891558ac701eca45cd305e297c39ba12665f0cf9f55db6b060d498c8b02e7b6`
and the ZX image was `e0fd45fca34a0638ff8a4575752bb25216ffed41657b4ab5fc621f89846b3a90`.

| Habits | First dispatch (ms) | Repeat median (ms) | Estimated first presentation (ms) | Content intervals above 30 ms in four gestures |
| --- | ---: | ---: | --- | ---: |
| 60 | 28.97 | 19.77 | 84.06–86.07 | 1 |
| 200 | 32.22 | 25.43 | 88.90–90.91 | 2 |

The first check filled 2,085 sampled pixels and the last undo left zero.
Both sizes passed reopen, failed-write rollback and retry. The 200-habit
upward fling had a 34.58 ms peak presentation interval. At offset 3,957
the outgoing and replacement pictures swapped 48.3 ms apart. The different
clocks and queued frames limit attribution to a particular visible frame.

Separate instrumented builds timed native tree construction, restoration,
CSS and layout. The timers add overhead. A refill can run while the previous
picture still moves. Its duration measures work on the UI thread and does
not directly measure the gap between displayed frames. CSS time is included
in build time and can also be included in restoration time.

The native Linux sliding list with 32 visible rows and changing themes
needed 6,577 style computations across 128 steps after the CSS changes.
Adding a pointer enter and leave on the roots before each shift brought
that to 19,507. Ziran had been disabling all style reuse when the roots
lost their initial styles, even for retained rows with an identical CSS
ancestry. With `59cdc7d3f` the same pointer sequence took 8,587 style
computations, 56% fewer. Both versions matched the fresh render's layout,
clicks and accessibility. The retained run laid out 304 flex rows versus
5,152 from scratch. A separate 256-step randomized comparison matched up
to 3,572 nodes. These counts measure native renderer work on Linux.

### Where the 200-habit refill time went

The first upward fling refill in two diagnostic runs had the same 1,390
nodes, 544 built nodes and 47 restored regions. The ZX image above was
identical. The second host included `54bf7dc3d` and `fa89be840`, before
the root eligibility and geometry reset changes. The first host APK began
`d3a4773e5481` and the second `35f16f87d284`. Android scroll and timing
changes also landed between builds, so this is a comparison of two runs,
not an isolated estimate of each change.

| Work in the first refill | Before | After |
| --- | ---: | ---: |
| CSS computations | 1,390 | 1,390 |
| CSS cache hits during build | 1,193 | 1,370 |
| IDs retained by the selector filter | 70 | 4 |
| Missing parent cache entries | 45 | 3 |
| CSS computation (ms) | 131.4 | 16.8 |
| Region restoration including CSS (ms) | 108.9 | 9.4 |
| Tree build (ms) | 218.1 | 87.7 |
| Both layouts combined (ms) | 42.0 | 32.2 |
| Whole refill (ms) | 295.6 | 149.3 |

Two cache mechanisms interacted. Descendants displaced frequently used
parent identities. A coarse selector filter also included otherwise
irrelevant day IDs in the cache key, splitting the cache for their children.
Both effects are reproduced in `tests/css_relations_test.c`. Even after
those fixes, 49 of 50 candidate regions had matching style identities and
none could skip the initial cascade on this first refill. This is the case
addressed by the pointer regression above. The temporary probes were removed.

### Moto verification through Ziran `dca7ee9bc`

The offline ARMv7 AOT host retained the standard frame and input timers.
The installed APK matched SHA-256
`9efaaba0e483f922f0aa6c79e251005b20580d31653d2b0b05169be1b850441e`
with the same ZX image. This run also includes Android glide scheduling
changes made in parallel. One run per size cannot isolate their contribution.

| Habits | Tab dispatch (ms) | First dispatch (ms) | Three repeats (ms) | Median repeat (ms) | Estimated first presentation (ms) |
| --- | ---: | ---: | --- | ---: | --- |
| 60 | 167.40 | 28.96 | 32.15, 18.50, 19.53 | 19.53 | 96.45–98.46 |
| 200 | 328.62 | 32.67 | 27.54, 33.85, 24.82 | 27.54 | 92.42–94.42 |

One content interval exceeded 30 ms during the 60-habit slow upward swipe.
The other seven gestures had none. No content interval exceeded 50 ms.
The 200-habit upward fling presented 96 frames with a peak interval of
17.52 ms. No gesture reported an exhausted glide range. Four intervals
over 50 ms were scrollbar fades. Check and undo again changed the sample
from 2,085 filled pixels to zero. Both reopen, rollback and retry sequences
passed. The disposable package was removed.

Repeat dispatch still exceeded 16.67 ms for both sizes. The 200-habit
median increased by 2.11 ms against the earlier run in this section.
The second repeat took 33.85 ms inside dispatch with 2.09 ms in the queue.
The first repeat dispatched in 27.54 ms but presented at 112–114 ms,
about 60 ms after swap. These are separate delays. A fast scroll refill
does not eliminate either one.

## Where a check-in spends time outside retained rows

One Moto e6 play launch with 200 habits, 730 days and three check/undo
pairs used ARMv7 AOT image `e0fd45fca34a0638ff8a4575752bb25216ffed41657b4ab5fc621f89846b3a90`
and timing APK `5e8d19af5556e94d90d5d41d5fa3ecc009f0a593cfcceabe432cd4af101016a5`.
Temporary timers around pointer release and layout recorded 675 mounted
nodes on each tap. Every pass reused 27 regions and laid out one changed
region. The two region columns are included in layout. Each median is
calculated independently over the five taps after the first.

| Tap | Handler ms | Binding ms | Layout ms | Reused regions ms | Changed region ms | Dispatch ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| First | 15.74 | 6.48 | 7.57 | 0.75 | 0.37 | 36.63 |
| Repeat median | 8.37 | 1.67 | 10.07 | 1.12 | 0.47 | 24.84 |

A second pair of diagnostics used image `b40f059d9428ca800345fd4896e45e0e5cbcdc98c0f4362ef58332e64943c0f8`
with Habits `852cedac8`. The installed APK hashes were
`8095e4296da3d651d5da05b6a5d803d7885c38a5b5e1ad92a020ed3822f66cbc`
and `9acb4bf7f3763245801dd5acc969e2a5e320ee74b089191b63a505a3f7673d11`.
The old Android metric cache mapped equal-weight integer sizes four pixels
apart to one slot. On the last five 311-lookup passes each made four JNI
calls costing 0.81–1.04 ms per pass. Ziran `5d987f8ae` made zero in the
same passes. Width measurements still missed 8–12 times per pass.
The second build also timed individual layout nodes. Its three busiest
containers (2, 3 and 58) each spent about 1 ms outside uncached child
calls. That time can include a retained child. The probes have different
overhead, so dispatch differences between these APKs cannot establish a
speedup.

### Android label retention and nested scroll bounds

Two more 200-habit runs on the same `b40f059d9` image recorded height and
short-label width calls at scene publication. Both used identical counters.
The installed diagnostic APKs had SHA-256
`dad79d42256178d467b5aac8f962f5541bf197118fe099ec2c3f9b74a3c8080c`
and `cc9c04fbd29e626407716aa5aadf58ef913ea64e2ca822bd06a38c135d89da15`.
On the last five passes all 52 short-label misses found no saved widths.
None found a label already holding two styles. A full set of four slots
always evicted the first entry, even if the other entries were stale.
Ziran `4990e6b59` distributes those probes and replaces the oldest entry.
Ziran `7f079317d` skips measuring text whose clip is already inside the
parent's measured scroll range.

| Per repeat pass | Before both | After both |
| --- | ---: | ---: |
| Height lookups | 311 | 207 |
| Short-label width lookups | 170 | 66 |
| Android width calls | 8–12 | 0 |
| Median dispatch over five repeats (ms) | 23.21 | 20.59 |

The two changes together removed 104 width and 104 height lookups per
repeat. First-use measurements still occur. The dispatch medians are from
one launch per build and include instrumentation.

### Moto verification through Ziran `4990e6b59`

The fresh offline ARMv7 AOT build retained only the standard input and
frame timers. The installed SHA-256 was
`8eb10824c8fe7891178c87dac2f81065364ffaff10209797209799a1162f5781`
with the same `b40f059d9` ZX image. Each fixture ran three check/undo pairs.

| Habits | Tab dispatch ms | First dispatch ms | Five repeat dispatches ms | Median repeat ms | Estimated first presentation ms |
| ---: | ---: | ---: | --- | ---: | --- |
| 60 | 167.07 | 31.62 | 20.72, 15.83, 16.31, 16.08, 15.87 | 16.08 | 83.91–85.92 |
| 200 | 334.55 | 29.18 | 52.92, 21.72, 19.12, 24.16, 20.59 | 21.72 | 85.67–87.68 |

Using only the first three repeats to match the earlier `dca7ee9bc` run,
medians changed from 19.53 to 16.31 ms and from 27.54 to 21.72 ms. The
60-habit first dispatch rose by 2.66 ms. Both first presentations were
earlier. These single launches include other intervening changes and are
insufficient to attribute timing differences to any individual commit.
The 52.92 ms dispatch waited 0.97 ms in the queue. Its scene was published
about 0.31 ms before dispatch ended. The trace has no inner timers to
identify which operation delayed publication.

The eight gestures had four content intervals over 30 ms, up from one in
the previous run. Two occurred during the 60-habit slow upward swipe and
one in each 200-habit fling. No content interval exceeded 50 ms. The four
longer intervals were scrollbar fades. No gesture exhausted its glide range.
Both sizes went from 2,085 filled pixels to zero and passed reopening,
failed-write rollback and retry. The disposable test package was removed.

### Separating first check-in, first undo and steady taps

Moto e6 play, offline ARMv7 AOT timing package. Each install used 200 habits
with 87,833 days first, then 60 with 26,356. The first undo followed a 25 s
or 15 s pause respectively. Four more taps followed at one-second rests.
The table uses milliseconds. Temporary inner probes cover the pointer release
handler, three mounts combined, the first of those mounts, pointer restyle,
motion and layout. Dispatch is the enclosing Android measurement.

| APK SHA-256 prefix | Habits | Tap | Handler | Bindings | Day cell within bindings | Restyle | Motion | Layout | Dispatch |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `345df502f809bbf` | 200 | First | 15.08 | 6.50 | 4.62 | 3.64 | 0.85 | 5.59 | 33.84 |
| | 200 | First undo | 12.04 | 6.33 | 5.14 | 0.33 | 1.30 | 5.91 | 29.34 |
| | 200 | Five repeats, median | 8.08 | 2.34 | 0.95 | 0.33 | 1.25 | 5.91 | 21.47 |
| | 60 | First | 9.24 | 4.65 | 2.38 | 3.46 | 0.91 | 6.40 | 27.20 |
| | 60 | First undo | 5.45 | 5.48 | 3.46 | 0.28 | 1.04 | 6.00 | 21.35 |
| | 60 | Five repeats, median | 4.58 | 1.87 | 0.72 | 0.25 | 1.04 | 5.92 | 16.37 |
| `40d803a46c19da7` | 200 | First | 15.54 | 7.06 | 4.18 | 3.33 | 0.75 | 5.71 | 35.16 |
| | 200 | First undo | 8.32 | 5.36 | 4.36 | 0.28 | 1.10 | 6.52 | 24.47 |
| | 200 | Five repeats, median | 7.65 | 1.98 | 0.84 | 0.25 | 1.07 | 5.51 | 20.06 |
| | 60 | First | 9.24 | 4.50 | 2.32 | 4.00 | 0.94 | 5.29 | 26.53 |
| | 60 | First undo | 4.78 | 4.70 | 2.90 | 0.22 | 1.03 | 5.16 | 18.55 |
| | 60 | Five repeats, median | 4.69 | 1.88 | 0.74 | 0.25 | 1.03 | 5.30 | 16.57 |

Both APKs contain image `b40f059d9428ca80`. The second includes the
[retained motion change](https://git.waozi.xyz/ziran/ziran/commit/2772f6b6a994c27207c3f388f1b8fcf9c4fdd501).
Other GPU changes and scheduling vary between installs. Each median is
independent. The 200-habit repeat median fell 1.41 ms while the 60-habit
median rose 0.20 ms. The motion pass alone cannot explain either result.

On the second build the 200-habit first handler used 13.49 ms of thread CPU
in 15.54 ms elapsed. Its first undo spent 4.36 ms refreshing the day cell,
versus 0.75 ms across the final two taps. At 60 habits the corresponding
cell times were 2.90 and 0.72 ms. The changed cell is the first mount, so
this span also includes work paid once per batch. The experiment cannot
separate idle time from first undo, nor reproduce the prior 52.92 ms spike.
The call path includes merging a fresh days array and, for a small history
update, assembling the document and submitting the conditional write before
returning. The store reuses escaped fields but still joins the complete
header with habit definitions. The handler timer includes all these steps.

The first build had four moving-content intervals over 30 ms in eight
gestures. The second had three, all at 200 habits. Draw plus swap in those
three took 21.64, 10.03 and 7.53 ms. The latest successful swap inside an
interval need not be the displayed buffer. No glide exhausted its range.

### Where the input-to-display time goes

APK `ea6c3e196865939` removed the inner probes and added the
[dense array slice change](https://git.waozi.xyz/ziran/zx-runtime/commit/5d3c67c5c0d8663937aa0db628fa10fe2d4d2e12).
The unchanged app image still constructs a new array. Its runtime can now
append one row without immediately growing and copying the array again.

| Habits | Tap | Event to receipt | Queue | Dispatch | End to submit | Submit to swap start | Swap | End to ready | Ready to display |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 200 | First | 12.00 | 1.14 | 30.89 | 6.29 | 2.75 | 1.73 | 26.25 | 17.67 |
| 200 | Repeat median | 16.00 | 0.93 | 19.57 | 2.22 | 2.75 | 2.84 | 11.18 | 15.08 |
| 60 | First | 13.00 | 1.55 | 26.87 | 6.41 | 3.17 | 1.81 | 26.17 | 11.75 |
| 60 | Repeat median | 18.00 | 1.93 | 16.18 | 1.98 | 2.60 | 2.69 | 11.38 | 5.53 |

Values use clock-bound midpoints in ms. First presentation was 97.72–99.72 ms
at 200 and 89.74–91.75 ms at 60. The same scene damage of 530 × 775 required
an age-three repair of 720 × 1,392 pixels on the first tap. Subsequent repairs
were 555 × 775 or 530 × 775. The first swap took under 2 ms at both sizes,
yet the buffer took another 26 ms to become ready. The repeated pattern
across installs warrants isolating the cost of the large repair. These timers
do not distinguish individual GPU commands from compositor scheduling.

First documents were 109,636 and 33,415 bytes respectively. All five 200-habit
repeats exceeded 16.67 ms, ranging from 19.45 to 21.36 ms. One 60-habit
repeat exceeded the budget at 17.43 ms. Three moving-content intervals exceeded
30 ms in 558 frames across eight gestures, one at 200 and two at 60. All
three were under 35 ms. Four other gaps were limited to scrollbar damage.

### Testing an earlier render alarm

APK `28106d874a6fff1` used the same image and shortened the half-frame
wait for a fresh scene after an expensive retained redraw. It had no content
miss at 60 habits in 245 frames and four at 200 in 287 frames. Three gaps
lasted about 34.6 ms. The 86.59 ms gap at frame 70 of the downward swipe
contained two successful swaps. The first completed 63.00 ms into the gap.
The last drew a 622 × 6 strip with glide off, taking 1.45 ms including swap.
No GPU queue wait of 1 ms or more was logged inside any of the four gaps.
The narrow height alone does not identify the element. The gap includes a
period without completed swaps, and the last swap cannot explain it.

First and median repeat dispatch were 26.69 and 22.15 ms at 200, 26.05 and
16.75 ms at 60. One launch per build cannot establish causality. The change
failed to demonstrate a consistent gain and was [removed](https://git.waozi.xyz/ziran/ziran/commit/7f0d24afc7496e041fe11a7cc99696658de31bb7).
All four installs verified the cell changed from 2,085 filled pixels back to
zero, reopening, failed-write rollback and retry at both sizes. The disposable
package was removed after each run. These measurements cover the named APKs.

### What made unchanged habit names repaint

The [disjoint repair path](https://git.waozi.xyz/ziran/ziran/commit/5c056dda25e31b233b6fd0b0969bb9572d05d3de)
can keep up to three separated edits when their padded pixel area is at most
one quarter of the enclosing box. A [GPU test](https://git.waozi.xyz/ziran/ziran/commit/3eb354dedbbc57690825c08120631550ad14681c)
erased two prior edits to simulate an age-three buffer and compared the
result byte for byte against a full repaint. That passed, but the first Moto
build still painted a single large region on every check-in.

A temporary quad trace on the 60-habit fixture found six unchanged label
bounds at y = 136, 196, 256, 316, 376 and 436 plus four date headings in
both the removed and added sets. The renderer compared positions inside the
packed glyph page. A changed total could relocate unrelated labels on that
page. [Using the original mask and crop](https://git.waozi.xyz/ziran/ziran/commit/463aaf31c1427b596eeabdb5e59e076f3f86fb95)
keeps the label stable across repacking. The regression checks that changing
the crop still invalidates it. Neither timed build included the quad trace.

Moto e6 play, two years of records, ARMv7 AOT, 200 then 60 habits, one
launch per size per APK, three check-in and undo pairs. Both APKs used
image `b40f059d9428ca80`. Actual repair pixels sum the declared scissor
areas. This measures covered area, not the number of GPU instructions.

| APK SHA-256 prefix | Habits | First repair | Taps 2–3 each | Taps 4–6 each | First dispatch ms | Repeat median ms | Repeat presentation median ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `827fdd2041772cef` | 200 | 1,002,240 | 430,125 | 410,750 | 36.17 | 20.04 | 63.21–65.22 |
| `3c230f645fa8c5b9` | 200 | 999,360 | 133,584 | 6,482 | 27.99 | 19.80 | 71.36–73.37 |
| `827fdd2041772cef` | 60 | 1,002,240 | 430,125 | 410,750 | 26.69 | 16.66 | 64.28–66.29 |
| `3c230f645fa8c5b9` | 60 | 999,360 | 188,700 | 91,960 | 26.63 | 17.32 | 57.75–59.75 |

At 200 habits the last three taps used three regions, reducing repaired area
by 98.4%. At 60 the smaller enclosing box alone saved 77.6%. The first
repair still covered almost the entire viewport. With the revised keys the
first taps reached the screen at 92.69–94.69 and 85.73–87.74 ms respectively.
The 200-habit repeats included two intervals of 40.21 and 33.09 ms from
swap return to presentation. In those samples the reported ready times
preceded swap return by 1.60 and 0.64 ms. The display can remain late even
when the buffer is ready. The samples do not establish a speedup in total
latency. The renderer change also does not remove handler or layout work.

The new build had one content gap of 34.66 ms in the 200-habit upward
fling and none at 60 across 533 frames in eight gestures. Five separate
longer gaps were scrollbar fades. No gesture reached the glide limit.
A concurrent Android flick change also landed between builds, so the
scrolling difference cannot be assigned to glyph keys alone. Both installs
passed reopening, rollback and retry. Checked and undone captures matched
between builds across rows 50–1379 except for the 7 × 53 scrollbar thumb
on the first 200-habit capture. Both disposable installs were removed.

### Separating check-in submission from display latency

[Habits 948765e](https://git.waozi.xyz/waozi/habits/commit/948765e189af102b8973a1a2c6f6b9fc5688e8ce)
uses the measured header length for the initial checkpoint and subsequent
single-day saves. On histories with at least 128 records, headers of 32,768
string units or more take the preview path. This moves encoding and conditional
submission out of dispatch. The header still contains the habit definitions.
The threshold is a scheduling choice. The format and conflict checks are unchanged.

Moto e6 play, signed offline ARMv7 timing APK `d5829690ff0b1b7e`, app image
`1a974909da054d5d`. Each size has one first tap and five alternating repeats
under the same protocol as the preceding run. All times are milliseconds.
Each repeat column uses its own median. Durable is the upper observation bound
from the write watcher. Submit measures dispatch end to GPU submission.

| Habits | Tap | Dispatch | Submit | Presentation | Durable |
| ---: | --- | ---: | ---: | ---: | ---: |
| 200 | First | 26.98 | 6.34 | 80.97–82.98 | 96.70 |
| 200 | Repeat | 14.86 | 2.56 | 61.63–63.64 | 76.39 |
| 60 | First | 27.30 | 8.50 | 85.35–87.36 | 92.97 |
| 60 | Repeat | 13.29 | 9.96 | 65.05–67.06 | 72.12 |

At 200 habits the five repeats took 17.02, 14.86, 16.08, 14.86 and 13.55 ms.
At 60 they took 16.32, 13.29, 13.02, 12.77 and 13.73 ms. Both medians fell,
yet repeat presentation at 60 rose by 7.3 ms. Three of those five releases
waited 20.68, 9.96 and 12.52 ms from dispatch end to submission. Publication
was already complete before dispatch ended. The interval includes scheduling
and capture. It cannot be assigned entirely to either. The first taps still
repaired 999,360 pixels and became ready 25.88 and 26.33 ms after swap return.

Of 560 frames across eight gestures, two moving-content gaps exceeded 30 ms,
both at 200 habits (34.72 and 34.68). Both contained two swaps and no logged
GPU queue wait. Four other gaps were scrollbar fades. No glide limit was hit.
Both sizes verified 2,085 checked pixels and zero on undo, reopening, failed
write rollback and retry. The temporary package was removed.

### When a completed tap waits for the next display callback

Two more offline Moto e6 play installs used the same `1a974909da054d5d`
app image and protocol. APK `6dae6bbd1e035d79` includes the
[scroll box traversal](https://git.waozi.xyz/ziran/ziran/commit/46774cb9f3c74400500ef6f3b6d392c44dedfafd).
Restoring scene marks and reordering paint visit the synced scroll boxes
instead of searching all nodes. This did not consistently lower dispatch.
APK `704fa9b110787709` also includes the
[Android tap scheduling change](https://git.waozi.xyz/ziran/ziran/commit/76286a34f2758dd1aa92776afcdb889821760f86).
A pending callback could keep a published tap waiting until the next refresh.
A completed tap with a dirty scene now advances that callback to the next
runtime turn. Drag, selection and launch continue on the ordinary frame clock.

| APK | Habits | First dispatch | Repeat median | Repeat maximum | Maximum repeat dispatch end to GPU submit | Median repeat presentation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `6dae` | 200 | 26.32 | 14.25 | 25.12 | 12.44 | 66.33–68.34 |
| `6dae` | 60 | 28.01 | 14.73 | 16.93 | 19.72 | 51.65–53.66 |
| `704f` | 200 | 25.20 | 15.73 | 16.39 | 2.48 | 60.79–62.83 |
| `704f` | 60 | 22.74 | 13.16 | 15.52 | 2.16 | 49.35–51.37 |

Values are milliseconds, with five repeats per row. On `704f`, dispatch for
200 habits took 15.73, 12.73, 13.35, 15.91 and 16.39 ms after the first tap.
At 60 it took 15.52, 13.16, 14.59, 11.34 and 12.88 ms. All ten met 16.67 ms
in this sample. Median repeat readiness to display was still 15.40 and
15.38 ms. First presentation took 84.18–86.20 and 79.98–81.99 ms. Each
first repair covered 999,360 pixels and readiness followed swap return by
25.91 and 25.89 ms. First durable upper bounds were 107.02 and 123.39 ms.
Repeat medians were 84.25 and 69.23 ms. The slowest observed upper bound
was 141.85 ms for the first undo at 60. Preview is distinct from durability.

Both builds had one moving-content gap above 30 ms per size, all on the
upward swipe. On `6dae` these were 34.64 and 34.72 ms across 557 frames.
On `704f` both were at interval 1 of the upward swipe across 562 frames.
The 34.65 ms gap at 200 included 2.17 ms drawing and 8.73 ms swapping.
The 34.67 ms gap at 60 included 2.49 ms drawing and 14.88 ms swapping.
Each had one swap, completing 18.22 or 18.28 ms after the preceding display.
Both glides were inside the mounted range. Neither trace establishes why
the swap missed the display deadline. Each build also had four fade gaps.
No fling exceeded 30 ms while content moved. Both builds passed pixel,
reopen, failed-write rollback and retry checks. Test installs were removed.

### Why the first full repair was expensive on the Moto e6 play

The 60-habit scene had 151 batches. Probing the actual draws showed that
before drawing useful color, two opaque panels painted `#fafafa` over the
same clear color. The first ended at 1422.767 pixels on a 1423-pixel surface,
so it failed the full-coverage check. A clipped panel then covered another
90.2% of the screen. The [scene change](https://git.waozi.xyz/ziran/ziran/commit/aa95a91df7dace877a0d6f7064a378d6a779a0ee)
removes these redundant draws only while the clear is still untouched.

A translated image covered 74.1% of the surface. Mapping 411 × 813 to
720 × 1423 gave horizontal and vertical scales of 1.75182 and 1.75031.
Even after its clips had been resolved, an exact scale equality check sent
it through the general shader. The [shader change](https://git.waozi.xyz/ziran/ziran/commit/ba514094d3bcea558f969c832b642e64ae1592f2)
projects pixel widths onto the rounded edge normal inside the antialias band.
The renderer still repaired 999,360 pixels on every first check-in.

The offline ARMv7 AOT builds used image `1a974909da054d5d`, 200 habits
followed by 60, one first check-in and five alternating changes per size.
`704f` is the preceding run. `e134415a898765ad` includes the clear change.
`c52411def99de83c` includes both changes and an intervening whole-texture
storage change. These are sequential measurements, not isolated estimates
of the effect of each commit. All times below are in milliseconds.

| APK | Habits | First dispatch | First swap return to ready | First visible | Repeat dispatch median / max | Repeat visible median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `704f` | 200 | 25.20 | 25.91 | 84.18–86.20 | 15.73 / 16.39 | 60.79–62.83 |
| `704f` | 60 | 22.74 | 25.89 | 79.98–81.99 | 13.16 / 15.52 | 49.35–51.37 |
| `e134` | 200 | 26.13 | 11.24 | 74.18–76.20 | 14.03 / 16.94 | 57.75–59.77 |
| `e134` | 60 | 23.25 | 11.20 | 61.46–63.48 | 12.38 / 13.94 | 54.49–56.51 |
| `c524` | 200 | 25.40 | 5.98 | 69.04–71.05 | 14.71 / 16.16 | 59.15–61.18 |
| `c524` | 60 | 22.99 | 5.80 | 62.57–64.59 | 12.98 / 15.45 | 56.47–58.49 |
| `c524` rerun | 200 | 25.27 | 5.82 | 69.12–71.14 | 14.99 / 16.89 | 51.97–53.98 |
| `c524` rerun | 60 | 22.87 | 5.89 | 63.63–65.65 | 13.62 / 19.39 | 59.11–61.13 |

The first repair reached readiness about 77% sooner after swap return.
That does not translate into a 77% drop in tap latency. At 60 the median
repeat even displayed later than on `704f`. Across the five repeats on the
first `c524` run, mean event-to-receipt was 14.80 ms and ready-to-display
was 22.09 ms. On the rerun these were 17.00 and 18.74 ms. The first undo
on the rerun missed the 16.67 ms dispatch target at both sizes. The other
18 of 20 repeats across the two `c524` runs met it.

`e134` had two content gaps above 30 ms in 535 frames. `c524` had two
in 533 frames (34.63 and 34.56 ms), then one in 556 frames (34.65 ms).
All were the first interval of a fling. On the rerun the presented buffer
was ready 21.67 ms after the preceding display and waited another 12.98 ms.
Two swaps finished during the gap. Neither swap time alone identifies the
buffer. The runs had five, five and four separate fade gaps respectively.
No glide hit the captured range limit.

All three runs passed cell, reopen, failed-write rollback and retry checks.
The checked and undone captures at both sizes compared over 720 × 1330
pixels between `e134` and `c524` differed at 76 pixels each by one level
per channel at most. Between `c524` runs, only the seven-pixel scrollbar
strip differed in the checked captures. Both undone captures matched exactly.
The disposable packages were removed.

### A header drag inherited the preceding scroll target

A [retained motion test](https://git.waozi.xyz/ziran/ziran/commit/8f0a4238162eaa600ecd039400a5bd517a3cc36a)
reproduced an independent missed wakeup. A late finger sample whose time
was at or before the renderer clock changed the content position without
scheduling a frame. The test now observes one redraw and no extra wake once
the list reaches the new position, including a lift clamped to the end.

APK `a5e5ba88073acdbe` with that change and a concurrent upload change
still missed four moving intervals in 554 frames. The upward fling at 200
missed interval 2. At 60 the upward fling missed intervals 3 and 29 and the
return fling missed interval 1. The buffers became ready 18.75, 13.95,
−9.06 and 22.71 ms after the preceding display respectively. The negative
value means the buffer was already ready. Dispatch on the first undo at 60
was 17.27 ms. The other nine repeats met 16.67 ms. An earlier partial run
stopped on a temporary trace script error after the six taps at 200 and is
excluded from those counts. Its first undo took 16.70 ms.

The scrollbar started at physical y=251. In a separate 60-habit test the
three 90 ms downward flings from y=250 at x=582 took 27.94, 29.98 and
30.06 ms between the starts of the first two draws. None tracked a list.
All four starting at y=275, 300 or 350 tracked one, with 8.33–18.83 ms
between draws. All seven flings used the same 1050-pixel distance. A native
probe on `85215791e3333181` confirmed that y=250 mapped to logical y=112.
Pan direction was undecided throughout, yet box 58 moved. The press inside
the list at y=275 mapped to logical y=126 and claimed vertical movement.

The [routing fix](https://git.waozi.xyz/ziran/ziran/commit/058e2ca1f4d43e707fcaf78737147418721335f5)
preserves the old box for outstanding rest callbacks. Direct deltas now
require a direction claimed by the current gesture. A drag on a locked
control after a list fling failed before the change and passed afterward.
The [Moto check](https://git.waozi.xyz/waozi/breeze/commit/ef96953a905c36df4940c0308aea228db99cf590)
keeps the original y=250 to 1300 swipe and requires identical row pixels.
It then measures y=275 to 1325 and requires changed rows. Earlier return
fling counts did not measure the same interaction and are not comparable.

APK `4c83f5ef41a3aa7a` used image `4ba79a207f1c2705`, different from the
previous timing runs. Both header checks passed. Both in-list flings moved
rows. At 200 the return fling now produced 93 frames and release dispatch
took 2.02 ms. The renderer reached the lowest mounted offset of 4260.
The next swap came 50.99 ms later, including 42.42 ms before drawing.
The 34.71 ms presentation gap at interval 12 included two swaps. At 60
the return fling produced 65 frames and release took 3.21 ms. Interval 43
was 69.34 ms with no glide limit. The last draw and swap took 2.16 ms,
with glide off and damage of 622 × 73. The first swap was 47.64 ms into
the gap. These were the only two content gaps in 677 frames. There were
two separate scrollbar fades. Reopen, rollback and retry passed.

The [Habits change](https://git.waozi.xyz/waozi/habits/commit/555deced6e14a4307d8cd5acdef7f0b6241e4e5c)
uses the space left on each side of a centered window after reserving one
screen and two rows for a drag and lift. On the Moto the refill threshold
moves from 11 to 13 rows. A 603-pixel viewport test in both directions
keeps the existing band after 720 pixels and requires the next band by
900 pixels without exceeding 64 rows. The old code failed the latter check.

### Repeating the corrected test with the earlier centered refill

Two clean installations used the same APK `291ad1a1d6a5701c` and image
`590cee0e54cfb1f7`. Each ran 200 then 60 habits. Times are milliseconds.
Each repeat sample contains five taps. Visible times are measured from input.

| Build / run | Habits | First dispatch | First visible | Repeat dispatch median / max | Repeat visible median | Return fling frames / release dispatch |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `4c83` | 200 | 26.70 | 75.93–77.95 | 16.67 / 19.76 | 58.15–60.16 | 93 / 2.02 |
| `4c83` | 60 | 27.08 | 72.58–74.60 | 13.70 / 15.27 | 51.80–53.82 | 65 / 3.21 |
| `291a` 1 | 200 | 52.37 | 96.03–98.06 | 14.10 / 25.36 | 67.21–69.23 | 94 / 2.93 |
| `291a` 1 | 60 | 25.87 | 74.97–76.98 | 13.31 / 15.03 | 49.57–51.59 | 66 / 4.48 |
| `291a` 2 | 200 | 25.52 | 68.96–70.98 | 16.95 / 19.19 | 64.29–66.31 | 95 / 2.76 |
| `291a` 2 | 60 | 26.91 | 72.76–74.77 | 13.86 / 16.32 | 55.11–57.13 | 70 / 2.48 |

Neither run reached a mounted limit. All four header gestures preserved the
rows and all four return flings moved them. In 679 and 681 frames there
was one content gap above 30 ms and four separate scrollbar fade gaps.
The content gap was 34.65 ms at interval 2 of the first 60-habit upward
fling. The renderer reused capture 260 at offsets 185 and 358. The next
draw started 29.93 ms after the previous draw. The corresponding buffers
became ready 29.84 ms apart. Offset 471 was within the 0–2997 range, so
running out of rows cannot explain that interval.

All ten repeats at 60 met 16.67 ms. At 200 the first run missed on the
first undo (25.36), the second on repeats 2, 4 and 5 (16.95, 19.19 and
17.11). The 52.37 ms first dispatch was preceded by only 0.58 ms in the
runtime queue and followed by 4.13 ms from swap return to readiness. It
occurred before scrolling. These measurements locate the outlier inside
input processing but do not identify the operation responsible. Reopen,
failed-write rollback, retry and cell verification passed. Across runs only
the scrollbar differed on the checked screens. Undone screens matched.
Both test packages were removed.

## Counting repeated layout work and measuring reversal steps

The Moto e6 play ran the disposable offline ARMv7 AOT package. The 200-habit
fixture has 87,833 completions and the 60-habit fixture has 26,356. Separate
instrumented runs measured ten taps at 200. Counts include layout calls that
restore a cached region. They exclude descendants restored with the region.

| Diagnostic APK prefix | Mounted nodes | First layout visits | Duplicate visits | Cached roots | Median repeat layout ms | Median repeat motion ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `698d8ff423fa62f0` | 675 | 263 | 82 | 27 | 5.20 | 1.38 |
| `89de86e69c96c7c5` | 675 | 208 | 27 | 27 | 4.59 | 1.40 |

Keeping the already measured leading children of a flex column eliminated
55 duplicate visits. Skipping idle style copies left the motion pass nearly
unchanged. Ziran `ffadfdd28` subsequently limited timeline updates to dirty
or sampled records on stable visible trees. The instrumented comparison
predates that change. The two APKs also differ in the app's glide callback.
Neither run isolates a time saving from any single patch.

The following builds kept the standard input and frame timers only. Each
row covers one first dispatch and five repeats. The first presentation
estimate runs from the Android input event to SurfaceFlinger presentation.
A short dispatch does not guarantee an equally short wait for visible pixels.

| APK SHA-256 prefix | Habits | First ms | Repeat median ms | Slowest repeat ms | First presentation ms | Content gaps over 30 ms | Mounted boundaries |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| `9f879f9d0e50ed92` | 200 | 24.66 | 13.57 | 17.68 | 74.68–76.70 | 0 | 1 |
| `9f879f9d0e50ed92` | 60 | 23.87 | 13.83 | 14.96 | 71.35–73.37 | 1 | 0 |
| `fa7df5a762528eb9` | 200 | 25.38 | 14.34 | 16.05 | 73.84–75.86 | 0 | 1 |
| `fa7df5a762528eb9` | 60 | 24.93 | 12.70 | 14.74 | 70.74–72.76 | 1 | 0 |
| `15fefb825517d298` | 200 | 25.59 | 13.75 | 13.91 | 86.75–88.77 | 1 | 1 |
| `15fefb825517d298` | 60 | 24.55 | 12.80 | 17.46 | 70.92–72.94 | 1 | 0 |
| `006adfb5ce7f8e05` | 200 | 24.82 | 13.52 | 16.05 | 70.73–72.75 | 2 | 1 |
| `006adfb5ce7f8e05` | 60 | 24.15 | 10.72 | 14.64 | 76.99–79.00 | 1 | 0 |
| `c6112ac30d8b1029` | 200 | 26.89 | 13.70 | 17.56 | 66.55–68.56 | 0 | 1 |
| `c6112ac30d8b1029` | 60 | 22.67 | 13.23 | 18.38 | 71.91–73.93 | 0 | 0 |
| `06d33d1d55fbac44` | 200 | 24.03 | 14.34 | 18.34 | 76.01–78.02 | 1 | 2 |
| `06d33d1d55fbac44` | 60 | 26.73 | 12.09 | 15.25 | 73.47–75.48 | 0 | 0 |
| `53f60b734613a40c` | 200 | 26.62 | 16.41 | 18.63 | 71.41–73.43 | 0 | 1 |
| `53f60b734613a40c` | 60 | 27.44 | 15.20 | 23.52 | 71.26–73.28 | 0 | 0 |
| `53f60b734613a40c` | 200 | 25.41 | 14.14 | 16.80 | 72.94–74.95 | 0 | 0 |
| `53f60b734613a40c` | 60 | 24.62 | 12.64 | 16.85 | 71.28–73.30 | 1 | 0 |

### Reversal and touch pacing

A mounted boundary means the old capture reached its limit and the next
capture continued past it. This can happen even with on-time swaps. On
`9f879f9d0e50ed92` the return moved from 4,262 to 4,260 to 4,029 px. The
last two swaps were 18 ms apart. Tracking signed steps exposes the jump.
The early velocity trigger alone still reached 4,260. Adding the fresh
finger deadline in `15fefb825517d298` also left a boundary hit. The initial
staging rule in `006adfb5ce7f8e05` covered nine remaining rows, but the
measured handoff had twelve. The regression test now covers both.

In `c6112ac30d8b1029` the first replacement added 13 rows, then the next
added 27. In `06d33d1d55fbac44` that second batch added 31 and the swaps
across 3,480 were 88.20 ms apart. The corresponding presentation gap was
69.29 ms. Ziran `ed75ab1a4` also keeps optional collection out of scroll
frames, including the final moving frame. A native test verifies when it
runs. The phone traces do not identify collection as the cause of a gap.

### Two runs of the combined build

Both installs matched APK `53f60b734613a40ca88bde881fa86b8a3fb22ac387d083980d5b3d53f8bd643a`
and ZX image `72ad6a0ad1b678af5b80824732491e9570118508a4d0450acd1578a77934ff75`.
Habits `67c88e6` grew the lead over several updates. The first return added
13, 17, 17 and 17 rows. At 3,480 the signed steps were −44 then −149 px,
with 19.69 ms between swaps. The second run never reached a boundary.

Across 1,359 presented frames in 16 gestures there was one content interval
above 30 ms and four separate scrollbar fades. The 34.63 ms interval came
on the second 60-habit upward fling. Offset 794 was inside 0–2,997. Draw
and swap took 3.13 ms, and the buffer spent 19.48 ms ready before display.
No missing rows explain this interval. All four header swipes left the list
in place and all four return flings moved rows. Reopen, saved completions,
cell checks, failed-write rollback and retry passed. The package was removed.

All four first dispatches met 30 ms. Six of twenty repeats exceeded 16.67 ms,
three per size. The pooled medians were 14.54 ms at 60 and 14.31 ms at 200.
The slowest repeat took 23.52 ms at 60. The runtime queue preceding it was
0.67 ms. The first presentation estimates refer to the first display after
swap and can include a queued older buffer. These samples establish neither
a consistent tap improvement at 60 nor a worst-case frame guarantee.

### Separating UI thread work from scheduling on the Moto

An offline ARMv7 timing build (`6348547ef5a8ce87`) recorded monotonic and
thread CPU clocks inside the same release dispatch. The table reports ms.
Each repeat column uses its own median across eleven taps, including the
first undo after 15 seconds at 60 habits or 25 seconds at 200. The interval
before the targets includes the handler. The next interval includes all
three binding updates. Pre-layout includes pointer, style, motion and focus
work. The probes add overhead, so these are diagnostic costs.

| Habits | Tap | Elapsed | Thread CPU | Before targets | Bindings | Pre-layout | Layout | After layout through paint setup |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | First | 24.59 | 24.59 | 8.94 | 4.70 | 5.06 | 4.62 | 0.87 |
| 60 | First undo | 15.75 | 15.75 | 2.70 | 4.66 | 1.74 | 4.73 | 1.23 |
| 60 | Repeat median | 13.53 | 13.53 | 2.81 | 1.89 | 1.58 | 4.81 | 1.31 |
| 200 | First | 24.73 | 23.17 | 7.41 | 4.36 | 4.97 | 5.19 | 0.88 |
| 200 | First undo | 17.37 | 17.37 | 4.41 | 4.82 | 1.69 | 4.52 | 1.35 |
| 200 | Repeat median | 14.82 | 14.82 | 4.18 | 2.12 | 1.59 | 4.97 | 1.33 |

Elapsed time exceeded thread CPU by at most 0.162 ms on these 22 repeats.
This rules out a long scheduling pause during those dispatches. It says
nothing about input queueing or compositor delays outside that interval.
The first undo at 200 missed 16.67 ms despite spending less time in layout
than the median. A second probe (`6cf75ab142effc93`) at 60 timed the first
mount's build at 3.09 ms on the first undo and 0.54–0.59 ms on the last
three repeats. This includes evaluation of app expressions. The run does
not distinguish the idle interval from the first reversal. There were 27
nodes visited twice during layout. The motion pass took 0.84–1.06 ms on
repeats. The per-node timers alter dispatch and are excluded below.

[Ziran 1980432f5](https://git.waozi.xyz/ziran/ziran/commit/1980432f540aba5e4a10b5c007c423378dbfd3eb)
keeps the mapping from unique element IDs to node positions until a tree
build or a binding changes the IDs. Layout still updates the boxes.
[Ziran 09427b6aa](https://git.waozi.xyz/ziran/ziran/commit/09427b6aa20183e0706d4bccbe66ddbb46e024f3)
lets one leaf such as a checkmark enter or leave motion tracking without
reconciling every timeline. Ancestor changes still reconcile descendants.

### Repeatability on one signed diagnostic build

The Moto e6 play ran Android ARMv7 AOT 2.3.6-timing with Ziran `09427b6aa`,
Breeze `e85ed346a` and Habits `67c88e641`. The APK SHA-256 was
`00d822bcca062a6df7cd7a14ae559714c08f35a3185c9f8efac08f0d7c30a446`.
The image SHA-256 was
`72ad6a0ad1b678af5b80824732491e9570118508a4d0450acd1578a77934ff75`.
This build used standard input and frame timing without the temporary probes.

Each size had one complete six-pair run and nine two-pair cold check-in
runs using the same `first_check_in` function. The latter alternated size
order by run and force-stopped and reseeded the guest before each launch.
Each three-run batch used a new disposable install. The first undo followed
15 seconds of idle at 60 and 25 seconds at 200. The other repeats followed
one second plus verification. The rows for first undo and later repeats
partition all repeat dispatches. Times are ms and p95 uses nearest rank.
The previous build was not alternated, so this tests repeatability and
cannot isolate a speedup from either renderer change.

| Habits | Measurement | Samples | Median | p95 | Max | Above target |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 60 | First dispatch | 10 | 22.29 | 28.57 | 28.57 | 0 |
| 60 | First display upper bound | 10 | 69.82 | 79.77 | 79.77 | 0 |
| 60 | First save upper bound | 10 | 134.84 | 171.67 | 171.67 | 0 |
| 60 | All repeat dispatches | 38 | 11.19 | 17.56 | 23.32 | 2 |
| 60 | First undo after idle | 10 | 15.84 | 23.32 | 23.32 | 2 |
| 60 | Later repeats | 28 | 11.03 | 12.73 | 13.98 | 0 |
| 200 | First dispatch | 10 | 24.07 | 28.84 | 28.84 | 0 |
| 200 | First display upper bound | 10 | 71.31 | 79.31 | 79.31 | 0 |
| 200 | First save upper bound | 10 | 151.81 | 238.19 | 238.19 | 2 |
| 200 | All repeat dispatches | 38 | 13.07 | 23.82 | 30.34 | 2 |
| 200 | First undo after idle | 10 | 15.10 | 30.34 | 30.34 | 1 |
| 200 | Later repeats | 28 | 12.69 | 15.62 | 23.82 | 1 |

Targets were 30 ms for first dispatch, 16.67 ms for repeat dispatch,
100 ms for the first display estimate and 200 ms for the first durable save.
The first check-in followed the Habits tab presentation by 863–999 ms at
60 and 925–1,017 ms at 200. Battery temperature was 31–32 °C on runs 2–10.
The first run did not sample temperature. Battery temperature does not
establish CPU frequency or throttling.

All 20 first dispatches and 72 of 76 repeats met their targets. At 60,
the two misses were first undos of 17.56 and 23.32 ms. At 200 they were
a first undo of 30.34 ms and a later undo of 23.82 ms. The 30.34 ms event
also spent about 44 ms reaching the Android receive bridge, 0.30 ms queued
before dispatch and 125.73–127.77 ms from input to the next presentation.
The elapsed-only traces cannot assign that spike to a particular function.
The save brackets that crossed 200 ms were 179.79–238.19 and 138.57–213.34 ms.
Both renames were observed within 200 ms. Directory sync could only be bounded.

The complete run supplied 662 frames across eight gestures. The one content
gap over 30 ms was 34.55 ms at frame 37 of the 60-habit upward fling. Two
swaps occurred in that interval. SurfaceFlinger placed the ready fence 13.45 ms
before the previous presentation, with 17.28 ms between ready fences and
48.00 ms from ready to display. The last swap in the interval took 3.87 ms
including draw. It cannot be assumed to be the displayed buffer. Three other
gaps came from scrollbar fades. No glide reached its mounted boundary.

The checked and undone cells matched the earlier probe pixel for pixel.
Across rows 50–1379 only the 7 px wide scrollbar thumb differed on the
checked captures. Both undo captures matched throughout those rows. The full
run verified saved history after restart, failed-write rollback and retry.
All extra cold runs checked the edited document and the cell after undo.
These results cover synthetic offline guest data on one Moto.

### Opening the tab is a separate, larger cost

The same ten launches per size measured the tab before the check-in.
Dispatch at 60 took 167.08–181.82 ms with a 170.99 ms median. At 200 it
took 323.19–424.88 ms with a 332.87 ms median. The check-in targets above
start after navigation. They do not describe opening the page.

A separate build verified [thread CPU recording](https://git.waozi.xyz/ziran/ziran/commit/de00301aa07b67107cc3bcf4bf13d41acbea62c9)
and the [check-in summary](https://git.waozi.xyz/waozi/breeze/commit/8696fad6afcd8bf5de3d7fc38dd7cb2fd5b98a7d)
on the Moto. It retained the app image. The new APK had SHA-256
`9c5c51b84e892f6d7a0428fd318c0feadedaf046862a3ba14e8cb0aec1a63663`.
All ten dispatches had CPU records. Opening Habits used 168.46 ms of thread
CPU in 168.73 ms at 60, and 329.59 ms in 329.71 ms at 200. Neither run
reproduced the 30.34 ms undo. The timing cannot separate history decoding,
indexing, tree construction and rendering inside the tab dispatch. All
disposable installs were removed.

### Separating cold history work from layout on the Moto

Temporary runtime-thread clocks bracketed the two layout passes on the
first Habits tab tap. One earlier diagnostic run per size gave these CPU
milliseconds. These traces include logging overhead and are excluded from
the repeated launch comparisons.

| Habits | Before first layout | First layout | Between layouts | Second layout |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 176.77 | 6.58 | 50.18 | 6.86 |
| 200 | 264.38 | 5.25 | 48.98 | 6.74 |

A second diagnostic timed individual UI evaluations. One evaluation near the
root took 79.52 ms at 60 and 326.71 ms at 200, within first tree builds of
99.51 and 346.47 ms. These times overlap. The second tree builds took 49.93
and 50.63 ms. The first pass measures the viewport and day headings. The
second can then build the visible table. Timing the callback alone cannot
attribute all of its work to the renderer.

Today's progress requested an index of every saved day, then the wallet
visited the history again. The [Habits change](https://git.waozi.xyz/waozi/habits/commit/a3030582f153e30bae8907f4796bf3420f00b28f)
records ordered date ranges during compact decoding. A lookup can search
those ranges and the wallet can skip dates before the backdating cutoff.
The [isolated comparison](https://git.waozi.xyz/waozi/habits/commit/1d23edfc188fad55b319416f0e88dda989cf198f)
uses identical row objects before awards populate an index. Extended rows,
invalid calendar dates and heavily interleaved histories can still use the
general path. The fixture does not measure those cases or a wallet that
earns coins across the entire history.

The new offline armeabi-v7a timing APK used local sources without the
temporary logging. APK SHA-256 was
`d608be78488018c30e4a2c171dcd457d0ee86be0f80c8a8d2647d21f6e92a2df`
and app image SHA-256 was
`aecd1f871fede9e583a42502d43880dcfd77b3e1a1e3fc56afedb4a94882b1f5`.

Ten force-stopped launches at each size used the same synthetic 730-day
fixture procedure on ZE2223BQZT. One launch per size included four taps.
The other nine stopped at the first tab swap, alternating fixture order.
The previous and current builds ran in separate batches. The comparison
includes runtime changes between builds and is not an isolated A/B test.

| Habits | Previous dispatch median | New median | New min–max | Reduction | Median input-to-swap upper bound |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 170.99 ms | 109.40 ms | 107.04–113.10 ms | 36.0% | 186.11 ms |
| 200 | 332.87 ms | 127.76 ms | 122.02–140.53 ms | 61.6% | 212.61 ms |

The dispatch gap shrank from 161.88 to 18.36 ms. These are handler times.
The two runs with presentation samples put the tab on screen at 200.78–202.78
and 246.03–248.05 ms respectively. First check-ins took 24.66 and 26.89 ms
of dispatch and appeared within 75.77 and 74.03 ms. First save upper bounds
were 133.21 and 179.14 ms. The three repeats took 14.92, 12.00 and 11.94 ms
at 60 and 17.87, 11.80 and 11.91 ms at 200. The first undo at 200 exceeded
16.67 ms. Both runs verified the same day toggled in storage and the cell
fill returned from 2,085 pixels to zero. The navigation-only runs do not add
check-in samples. The disposable installs were removed. The release lock
was not used for this local-source comparison.

### Cold tab entry with measured style reuse

[Individual samples](moto-habits-measured-retry.csv) cover four disposable
Moto installations in A/B/A/B order with five cold launches per size per
installation. Each pair alternated fixture order. The ARMv7 timing APKs
used identical `app.zx` bytes (`aecd1f871fede9e583a42502d43880dcfd77b3e1a1e3fc56afedb4a94882b1f5`).
Battery readings ranged from 32 to 33 °C. The input happened about one second
after the first frame. A used the preceding history optimization. B also
included picture cache and pan changes alongside [style reuse](https://git.waozi.xyz/ziran/ziran/commit/eb2c3033b84719664605a8836e96933fdeb00c4a).
The later flex minimum-width change is outside this comparison.

- A `d608be78488018c30e4a2c171dcd457d0ee86be0f80c8a8d2647d21f6e92a2df`
- B `34c0e3a2b85c0bf0125dc7cef5b6be8fbe5912542a77c72358be8aac7f706e82`

Each cell gives median / maximum milliseconds. With ten samples per row,
nearest-rank p95 equals the maximum. The last two columns use the upper
input-clock bound. SurfaceFlinger can still present an older queued buffer.

| Habits | Build | Received to dispatch | Dispatch | Dispatch end to swap | Input to swap | Input to next presentation |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| 60 | A | 5.64 / 140.16 | 111.85 / 135.93 | 61.27 / 80.26 | 196.89 / 329.16 | 215.31 / 340.88 |
| 60 | B | 0.46 / 94.01 | 108.32 / 112.80 | 61.48 / 76.37 | 190.14 / 280.57 | 222.53 / 296.84 |
| 200 | A | 3.38 / 7.80 | 124.76 / 131.93 | 62.34 / 64.45 | 207.16 / 215.66 | 226.03 / 238.53 |
| 200 | B | 3.54 / 13.49 | 122.59 / 129.78 | 63.45 / 67.20 | 208.87 / 215.89 | 226.47 / 246.46 |

These launches show no median display improvement. At 60, the median from
swap to the next presentation increased from 15.76 to 22.97 ms. The worst
A launch waited 140.16 ms before dispatch, spent 105.5 ms in dispatch and
then waited 68.5 ms for swap. Its handler was faster than the cohort median.
The pre-dispatch delay and the roughly 62 ms after dispatch need separate
attribution. Medians across stages describe different samples.

## Separating the award poll from Habits navigation

The achievement check could block the same thread that dispatches taps.
The first poll indexed every stored day and then counted them all again.
Habits `fb4ee92` computes weekday counts and shared date totals during
compact decoding. It uses them only when all ranges have unique owners and
simple weekly completion rules. Repeated dates still use the last record
for awards and the first for the overview.

[Individual launches and build hashes](moto-habits-awards.csv) cover 26,356
and 87,833 offline check-ins. Ziran `56c9b1890` ran the same ARMv7 AOT
navigation test before and after the Habits changes. Each build alternated
fixture order. Builds ran in separate batches. All times below are ms.

For three launches per size per build, temporary monotonic probes timed the
first frame callback, `createHabitMetrics` rebuild, and the index call inside
that rebuild. Median initial callback / index / complete award rebuild was
413.15 / 70 / 158 before and 443.71 / 0 / 3 after at 60 habits. At 200 it was
1128.81 / 240 / 453 before and 1204.28 / 0 / 5 after. The initial callback
includes loading the history and became slower. One original 200-habit poll
ran inside the initial callback, so adding the two stages would double count
work. Index timing has whole-ms precision.

The following ten launches per size per build used only the standard input
and frame timing flags. The table gives medians except for the two maximum
columns. Queue time starts at receipt. Tree and layout sum the two passes
inside dispatch. Presentation uses the upper input clock bound and the next
SurfaceFlinger presentation after swap, which may contain an older buffer.

| Habits | Build | Queue max | Tree | Layout | Dispatch | Capture | Presentation | Presentation max |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | Before | 119.43 | 90.19 | 12.62 | 108.72 | 46.36 | 211.79 | 324.17 |
| 60 | After | 2.55 | 91.89 | 12.91 | 111.47 | 46.36 | 205.79 | 218.28 |
| 200 | Before | 26.57 | 105.56 | 12.71 | 124.01 | 47.10 | 237.94 | 252.08 |
| 200 | After | 12.48 | 113.50 | 13.16 | 132.58 | 46.87 | 238.55 | 252.21 |

The long award pause disappeared in the instrumented samples. The 60-habit
queue tail improved in this batch. At 200, tree work increased by 7.94 ms
and median presentation was essentially unchanged. The first tree measures
the viewport and headings, and the next builds the visible rows. These
measurements do not demonstrate a faster 200-habit tab or measure checkmarks.

## Restored history and the remaining cold tab cost

Habits `90f17a7` includes checkpoint replay and an endpoint check for days
newer than a saved range. The `latest` rows in the launch CSV use this
build with the same standard timing flags. The installed package hash was
verified on the Moto. All 20 launches took two tree passes inside dispatch.

| Habits | First tree | Second tree | Layout total | Capture | Dispatch | Queue max | Presentation | Presentation max |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 40.67 | 49.76 | 13.12 | 47.38 | 109.34 | 10.93 | 206.49 | 230.95 |
| 200 | 58.84 | 50.76 | 13.13 | 48.08 | 129.27 | 8.74 | 233.89 | 264.44 |

The first tree accounts for about 18 ms of the difference between sizes.
The second tree, layout and capture each differed by about 1 ms or less.
`Overview` builds `Summary` before it can read `habit-table-viewport`.
The summary counts every due habit and computes the wallet balance, while
visible rows wait for the second pass. These timings isolate the scaling
to the first pass. They do not separate the cost of those summary reads
from the rest of the first tree. Median presentation moved by less than
6 ms relative to `clean-before` at both sizes, and the maximum rose at 200.

[Check-in samples](moto-habits-award-checkins.csv) cover one launch per
size per build with eight check/undo pairs. The first batch also read the
process timing log between tab opening and the first check-in. The latest
batch used the ordinary harness. Do not infer a trend from two first taps.

| Habits | Build | First dispatch | Repeat median / max | First presentation upper | First durable upper |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 60 | fb4ee92 | 23.31 | 11.48 / 13.58 | 73.83 | 128.49 |
| 200 | fb4ee92 | 22.55 | 12.38 / 15.58 | 74.08 | 117.49 |
| 60 | 90f17a7 | 26.33 | 11.67 / 16.08 | 65.17 | 180.15 |
| 200 | 90f17a7 | 21.99 | 12.42 / 15.64 | 66.73 | 156.80 |

All 60 repeat dispatches were below 16.67 ms. The latest build's longest
save confirmation was 192.30 ms. Both builds passed cell pixel checks,
file comparison after each edit, forced restart and failed-write rollback.
On the latest build all four gestures per size had zero content intervals
over 30 ms. The approximately 381 ms intervals on upward swipes ended in
scrollbar fades. This sample covers the offline guest fixture only.

## Cold layout, row construction and the next frame

The Moto e6 play ran the offline ARMv7 AOT timing build of Inner Breeze
2.3.6 with 730 days of synthetic history. Each build had ten new processes
per size, alternating fixture order. Builds ran in separate batches, so
these differences are descriptive. The baseline is `latest` in
[the preceding run](moto-habits-awards.csv). The [new launch samples](moto-habits-width.csv)
include both installed APK and image digests. Battery temperature was 31 °C
in `cold` and 33 °C in `final`. Battery temperature alone cannot establish
CPU throttling. Values are medians in ms. With ten trials the nearest-rank
p95 equals the maximum. Presentation is the upper bound for the first
presentation after the correlated swap.

| Build | Habits | Trees in dispatch | Tree | Layout | Dispatch | Capture | Presentation | Dispatch p95 | Presentation p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 60 | 2 | 90.35 | 13.12 | 109.34 | 47.38 | 206.49 | 117.06 | 230.95 |
| Cold width | 60 | 1 | 82.63 | 12.11 | 100.15 | 47.57 | 201.80 | 104.17 | 237.12 |
| Final | 60 | 1 | 73.76 | 10.25 | 89.94 | 46.98 | 191.19 | 96.58 | 224.47 |
| Baseline | 200 | 2 | 109.90 | 13.13 | 129.27 | 48.08 | 233.89 | 146.65 | 264.44 |
| Cold width | 200 | 1 | 103.06 | 12.93 | 120.93 | 46.72 | 227.10 | 136.01 | 238.41 |
| Final | 200 | 1 | 87.64 | 11.84 | 104.12 | 47.65 | 208.40 | 107.76 | 228.80 |

The `cold` experiment used the renderer width change in `2195b9886` and
seven minimum-width labels from UI `b2d6df2`. The first pass formerly
stopped before the rows. Removing the retry saves only the duplicated
work above the rows. The final view uses one intrinsic-width column to
measure the widest label. Ziran checks both estimates during real layout
and corrects a mismatch before paint. The desktop test raises the heading
font to 64 px and checks the column expands.

A diagnostic build between batches measured two launches per size with
markers inside tree construction. It used Habits `77c45eb` and temporary
timing code, excluded from the table. All four builds reached the progress
label at node 13, after 23.54–24.39 ms at 60 and 41.39–41.92 ms at 200.
All ended at 375 nodes. The extra time was already present before the list.
The markers include eager evaluation and do not isolate a single function.
Initial styling accumulated 23.13–24.91 ms across the tree. The first rows
cost more than the later rows as the computed style cache filled.

The final batch used Ziran `81e899d3d` and Habits `d12e24e`. It reuses
verified ancestor identities for CSS variables, excludes fixed controls
from the initial row count, shares calendar work, and skips completion
views when every saved day precedes today and no linked sessions exist.
It retains the due IDs for incremental edits. These changes were measured
together. The 18–19% dispatch reduction cannot be assigned to CSS alone.
Scene capture still took about 47 ms at both sizes.

`later_tree_ms` records a separate tree begun after dispatch and before
the first swap, when visible in the log. A blank means unobserved. The
instrumented run showed the prepared list growing from 375 to 669 nodes.
The final run captured later trees on 7/10 and 8/10 launches respectively,
with medians of 40.30 and 41.57 ms. This work can overlap presentation.
Adding it to dispatch or assuming it ran on every check-in would overstate
latency. Any change to this reserve needs a first-fling coverage test.

### First checkmarks, repeated edits and immediate input

The [check-in samples](moto-habits-width-edits.csv) use the same final
APK as the cold runs, with 16 pairs per size. First taps landed 975–988 ms
after tab presentation. Times are in ms, with upper bounds for presentation
and durable writes. The first tap is a single observation per size.

| Habits | First dispatch | First presentation | First durable | Repeat dispatch median / p95 / max | Repeat presentation median / p95 / max | Repeat durable median / p95 / max |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 24.37 | 63.80 | 91.50 | 11.52 / 13.17 / 15.28 | 57.89 / 67.95 / 74.95 | 54.16 / 88.05 / 119.23 |
| 200 | 23.90 | 65.52 | 101.53 | 12.62 / 17.72 / 18.90 | 60.99 / 82.37 / 86.96 | 67.47 / 92.31 / 185.04 |

60 of 62 repeat dispatches fit 16.67 ms. At 200 habits attempts 16 and 30
exceeded it. Both sizes changed the same day on every tap, showed 2,085
filled pixels on the first check and zero after the last undo, then passed
process restart, failed-write rollback and retry.

[Six additional cold processes](moto-habits-width-early.csv) paired the tab
and day inputs without waiting for the file observer. On the Moto the shell
started the tab tap at (270, 1410), then started the (362, 303) tap after
200, 240 or 260 ms. The measured delay from presentation differed from the
requested gap. All six added one completion without removing any and showed
the filled cell. At 200 habits the earliest tap landed 4.55–6.57 ms after
presentation, waited 31.94 ms for dispatch and spent 21.30 ms in dispatch.
Presentation was bounded at 97.33–99.35 ms. The other five waited under
0.30 ms. This is consistent with overlap with the next tree, but the trace
does not directly attribute that queue time to a specific callback.

### Hidden checklist redraws during Habits scrolling

A separate Moto trace identified a second trigger for expensive tree work.
After two quiet seconds the shell polls services at one-second intervals.
Routines treats a gap longer than one second as a resume. Ordinary scheduling
jitter crossed that boundary, and the hidden checklist requested a redraw.
That reset the shell's quiet period and restarted the cycle. On a diagnostic
build (`cf7f1ed8d998`), 23 successive shell redraws named only Routines,
2.889 to 3.041 seconds apart. Temporary callback logging was removed.

[The shell change](https://git.waozi.xyz/waozi/breeze/commit/fd7547f39ee524dbe0cdc43219d9173f15519e4d)
keeps the background tick running but only uses its redraw result while the
checklist is mounted. Alarm navigation still has its own redraw path. Habits
also checks the renderer’s live per-box edge animation before preparing
extra rows. The latter change alone did not eliminate the stalls.

[Gesture data](moto-habits-idle-scroll.csv) covers the Moto e6 play in portrait,
offline, with 730 days of history. Each process opened Habits, waited 26 seconds
and alternated 200 ms swipes at x=582 between y=1200 and y=500. The harness
read SurfaceFlinger after 1.5 seconds and waited 1.8 seconds between samples.
The idle interval runs from 25 to 1 seconds before the first presented swipe
frame. The CSV separates scrollbar fades, which include quiet time, from
content. A wide but shallow edge effect counts as content. Times in the same
cell refer to successive gaps in one swipe. A tree can overlap GPU work.

The initial `scroll` sample caught an 86.65 ms gap with 29.34 ms of tree
work and 6.99 ms of layout. A second `trace` on the same APK did not reproduce
that gap. Its offset stopped around one second after the gesture began and
the edge usually finished before the 750 ms refill deadline. The trace does
not identify the callback responsible for the original gap. On `edgecheck`,
two more gaps (69.43 and 51.94 ms) overlapped tree work, with draw and swap
costs of 2.86 and 3.58 ms. These are different builds from a changing checkout.
The callback trace identifies the loop more directly than the gap counts.

| Run | Habits | Swipes | Presented frames | Idle trees | Content gaps 30–50 ms | Content gaps over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| scroll | 200 | 10 | 890 | unmeasured | 5 | 1 |
| trace | 200 | 10 | 895 | 0 | 3 | 0 |
| edgecheck | 200 | 20 | 1,733 | 8 | 5 | 2 |
| verified | 200 | 20 | 1,793 | 0 | 6 | 0 |
| verified | 60 | 8 | 715 | 0 | 2 | 0 |

The eight idle trees consumed 367.2 ms in 24 seconds. On `verified` the
remaining eight content misses all occurred between the first two displayed
frames (34.53–34.66 ms), with no overlapping tree or layout. No measured
glide hit the row limit. The long gaps disappeared in this sample, while the
short misses persisted. The sample does not establish a sustained frame rate.

On the final offline APK `75ed6b7dfd0c`, the check-in test opened new processes
and toggled one day four times at each size, verifying saved completions after
every edit and cell pixels on the first and last. After the first edit the
quiet windows of 14.61 and 26.24 seconds contained no trees. Times below use
upper bounds for presentation and durable storage. Dispatch excludes queueing.

| Habits | Attempt | Dispatch (ms) | Presentation (ms) | Durable (ms) |
| --- | --- | ---: | ---: | ---: |
| 60 | First | 24.16 | 73.40 | 128.00 |
| 60 | Undo after idle | 14.29 | 58.42 | 62.50 |
| 60 | Repeat | 12.40 | 45.48 | 53.38 |
| 60 | Undo | 11.58 | 55.58 | 58.81 |
| 200 | First | 30.38 | 76.74 | 147.12 |
| 200 | Undo after idle | 46.45 | 135.10 | 196.30 |
| 200 | Repeat | 12.70 | 47.10 | 53.66 |
| 200 | Undo | 12.57 | 61.95 | 199.03 |

The slow undo spent about 34 ms before input receipt and 14.56 ms queued
before dispatch. Dispatch itself also missed the one-frame repeat budget.
The trace cannot assign this outlier to a specific function. The 200-habit
first dispatch exceeded the 30 ms target by 0.38 ms. Both first checks were
visible within 100 ms and durable within 200 ms.

### Swipe onset and memory collection after a check-in

The Moto e6 play ran offline 730-day histories in an isolated ARMv7 AOT
installation. Each row below represents six pairs of 200 ms swipes at x 582,
between y 1200 and 500. The first upward swipe started after 26 seconds on
Habits. Each build was signed for testing, checked against the installed APK
by SHA-256 and removed after its run. The APK and ZX hashes in the
[swipe samples](moto-habits-onset-swipes.csv) differ across builds. These
are consecutive device observations. They do not isolate a single change.

`before` is the prior build at 200 habits. `after` recognizes delayed finger
samples that move a list even when their event time is older than its frame.
`rebased` also remembers the last displayed position when a new scene has
already incorporated the finger movement. `quiet` adds the post-release
collection delay. In the native GPU regression a held replacement at offset
90 used to wait 24 ms even though the display still showed offset 80. It now
waits one 16 ms tick. A replacement at the same offset still waits for input.
The test compares the rendered list and thumb with a fresh drawing.

The first presentation clock starts at native touch receipt, including travel
through touch slop. It does not establish when pixels first changed. The next
two columns count intervals longer than 30 ms between presentations 1 and 2,
then 2 and 3. The total includes all content intervals above 30 ms across
the gesture, excluding scrollbar fades. Counting only the first interval
would have hidden three later misses in the first 200-habit change.

| Build | Habits | First median / max (ms) | 1 to 2 | 2 to 3 | Total | Above 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| before | 200 | 56.76 / 102.88 | 5 | 0 | 5 | 0 |
| after | 200 | 58.38 / 104.98 | 1 | 3 | 6 | 0 |
| after | 60 | 60.60 / 116.89 | 0 | 1 | 1 | 0 |
| rebased | 200 | 59.60 / 107.97 | 0 | 0 | 0 | 0 |
| rebased | 60 | 63.78 / 113.08 | 0 | 0 | 2 | 0 |
| quiet | 200 | 53.78 / 107.03 | 1 | 0 | 3 | 0 |
| quiet | 60 | 60.71 / 123.06 | 0 | 0 | 0 | 0 |

First capture is a separate delay. With `rebased`, initial captures in the
first up and down swipes cost 20.9 and 23.2 ms at 200 habits, 23.9 and
23.0 ms at 60. The next ten swipes had median initial captures of 2.76 and
2.59 ms respectively. In the `quiet` 200-habit first reverse swipe, layout
ran for 12.5 ms and capture for 25.7 ms. The first presentation arrived
107.03 ms after native touch receipt. Pacing fixes cannot recover the time
before the renderer has a scene.

The [edit samples](moto-habits-onset-edits.csv) come from separate processes.
Each checked the stored completion set after every tap and verified pixels
on the first check and last undo. Attempt 1 followed 15 seconds of rest at
60 habits and 25 seconds at 200. Later attempts had a one-second wait in
addition to the observer and storage checks. Timings are in milliseconds.
Presentation and directory sync are independent upper bounds from finger
lift. Phase columns show the longest overlapping span of each kind, without
clipping to the first swap. Overlapping spans must not be added together.
Blanks mean unobserved. The full second after swap was traced for `quiet`
and recovered from the process log for `rebased` at 200 habits.

On attempt 3 at 200 habits, the `after` build spent 121.97 ms in a runtime
frame starting after scene capture. With separate phase timers in `rebased`,
the same attempt had a 124.48 ms frame containing 119.54 ms of optional
collection starting 21.06 ms after dispatch began. The day appeared within
53.94 ms but the directory sync upper bound was 210.59 ms. The original
trace window ended at swap, hiding the nested collection.

Ziran had treated an empty ready queue directly after release as idle.
Optional collection now waits for 250 ms of quiet after pointer input. A
combined tap updates the release clock just like a standalone pointer-up.
A native test covers an older queued frame, another tap and eventual
collection. Mandatory allocation limits still apply.

On the same `quiet` attempt the edit appeared within 47.98 ms and was
durable within 54.70 ms. Collection began after 361.49 ms and lasted
150.46 ms. This separates the pause from the observed save. It does not
reduce collection cost or rule out a tap landing during collection.

On the final 60-habit first reverse swipe, the control received cancellation
47.1 ms after touch receipt, layout took 10.6 ms, and capture took 26.6 ms.
The following interval was 17.3 ms. These traces do not separate Android
input batching from time travelling through the gesture threshold.

| Final build | First dispatch (ms) | First display upper (ms) | First durable upper (ms) | Slowest repeat dispatch (ms) |
| --- | ---: | ---: | ---: | ---: |
| 60 habits | 24.45 | 62.73 | 175.85 | 14.82 |
| 200 habits | 26.31 | 64.64 | 115.96 | 14.55 |

All ten repeat dispatches were under 16.67 ms. The idle windows of 14.48 and
25.00 seconds had no tree rebuilds. These are one first tap and five repeats
per size on this build. The sample cannot establish tail latency or predict
what happens when the user taps again during the later collection.

## What blocked the first swipe

The [swipe data](moto-habits-pauses-swipes.csv) and [check-ins](moto-habits-pauses-edits.csv)
come from the Moto e6 play, offline ARMv7 AOT timing builds and the 730-day
fixture in `moto-habits.py`. Each build ran 200 then 60 habits. Each size
started with a 26-second settle, three pairs of 200 ms swipes between y=1200
and y=500 at x=582, then a fresh launch for six edits including undo. The
harness verified each installed APK hash and removed the isolated package.
The CSV includes both APK and image identities. The images differ between
builds. Each size has only one cold pair per build.

`probe` added temporary raster and collection timers. `labels` used the
ordinary frame timing build with Ziran fca15ac01. Capture starts and durations
come from the first capture span within 200 ms of each native finger down.
Ready and shown use the first eligible SurfaceFlinger buffer. Blank fields
are unmeasured. In particular, the 60-habit reverse had a capture span but
no matched presentation in the label run.

| Habits | Direction | Cold masks | Raster ms | Capture before ms | Capture with idle preparation ms |
| ---: | --- | ---: | ---: | ---: | ---: |
| 60 | Forward | 18 | 7.52 | 11.56 | 1.60 |
| 60 | Reverse | 31 | 14.83 | 29.21 | 6.45 |
| 200 | Forward | 18 | 9.59 | 14.41 | 1.93 |
| 200 | Reverse | 35 | 16.38 | 28.60 | 6.44 |

The idle work moved rasterization ahead of the gesture. Across both swipe
runs with preparation, 58 slices populated masks, none starting between
finger down and release. The longest took 2.71 ms. The 1.5 ms time check
runs between labels, so a single raster call can extend a slice.

There was one content gap above 30 ms in each build across 1,065 and 1,068
frames respectively. All 12 gaps above 50 ms were scrollbar fades. At 200
habits the median time to first display across six swipes increased from
56.46 to 83.94 ms despite cheaper cold captures. All four first edits met
the 30 ms dispatch, 100 ms display and 200 ms durable targets. Repeat dispatch
reached 19.43 ms with preparation. No idle window recorded a tree rebuild.

The 200-habit edit collection retained 144,104 of 215,108 objects. Root
marking took 8.43 ms, tracing and weak processing 131.78 ms, large-object
sweep 10.58 ms, page sweep 40.13 ms and name cleanup 0.91 ms. The swipe run
retained 153,776 objects and spent 66.86 ms tracing. These are individual
pauses. Object count alone does not explain their difference.

### Delivering finger samples before Android batches them

`direct` adds the Android finger dispatch change in 9316883b7 and the runtime
worklist change in a28b611. It used the same temporary timers as `probe` plus
a timestamp at the first native pan. The ordinary touch threshold and move
coalescing stayed in place. Times start at native touch receipt, not the
physical start of the finger movement.

| Habits | First pan forward / reverse ms | Display forward / reverse ms | Median display over six swipes ms | First edit dispatch / display upper / durable upper ms |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 12.54 / 11.72 | 53.65 / 78.77 | 46.20 | 22.98 / 63.81 / 149.76 |
| 200 | 9.02 / 14.51 | 52.11 / 72.55 | 50.59 | 25.97 / 73.19 / 168.05 |

Across 1,085 frames there were two content gaps above 30 ms, both at 60
habits, 34.63 ms during glide and 34.80 ms after glide. The six gaps above
50 ms all occurred during scrollbar fades. Eight of ten repeat edits met
16.67 ms dispatch. The other two took 17.52 and 17.33 ms. No idle rebuilds
were recorded. These small samples do not establish a percentile guarantee.

The 200-habit first reverse still needed 12.04 ms of layout and 8.86 ms of
capture, although no new text masks were rendered in that capture. The
post-scroll collection spent 67.82 ms tracing and 58.41 ms sweeping pages.
The post-edit collection spent 119.18 ms tracing and 45.06 ms sweeping pages.
Removing the per-group emulated TLS call in the ARM output did not establish
a consistent improvement in the overall pause.

## Separate the first edit from the next frame and collection

[Per-edit data](moto-habits-collection.csv) covers one cold launch per size
on the Moto e6 play. Each run used the isolated ARMv7 AOT timing APK, 730
synthetic days, three edit and undo pairs, two ordinary swipes, two rapid
flings, restart, a rejected write, a control edit and undo. Both APKs passed
installed hash verification, changed-cell and saved-history checks, fixed
header and moving-row checks, restart and failure recovery. Both were removed.

`current` used Breeze 16b132806, SDK acfa3bef7 and runtime 2695d00.
`fast` used Breeze b27d8b390, SDK 594557cb4 and runtime 71090ae. These
are build labels. The compiler, Android glide code and ZX hash also changed.
The same-device comparison cannot isolate the collector or establish a trend.

| Build | Habits | Tab display upper ms | First dispatch ms | First display upper ms | First file sync upper ms | Forward / reverse ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| current | 60 | 205.77 | 24.81 | 71.00 | 132.65 | 50.64 / 79.61 |
| fast | 60 | 201.98 | 24.34 | 68.16 | 192.65 | 53.61 / 64.16 |
| current | 200 | 211.72 | 24.43 | 74.03 | 134.23 | 50.05 / 72.77 |
| fast | 200 | 213.87 | 24.13 | 74.01 | 175.75 | 45.68 / 73.54 |

The 60-habit case repeated a distinct 51.00 / 52.59 ms frame starting
431 / 565 ms after first dispatch. Callbacks used 24.72 / 25.81 ms and a
tree pass used 20.17 / 20.70 ms. Neither run showed this frame within the
first second at 200. The quiet-window tree count starts later and misses it.
The file was already synced. These traces do not identify the callback.

At 200 the fourth tap was followed by a 123.12 / 119.14 ms collection.
At 60 a 31.51 / 28.71 ms collection followed the first swap by more than a
second. Only opportunistic collections are tagged. A faster desktop record
trace did not translate into a comparable reduction in these phone pauses.
Of 20 repeats, 19 met 16.67 ms dispatch. The last 200-habit repeat took
18.62 ms on `fast`. The first file sync upper bound rose at both sizes.

Across 1,301 frames, two content gaps exceeded 30 ms. The 34.63 ms gap at
200 on `current` coincided with glide. At 60 on `fast` the 34.78 ms gap had
18.53 ms between ready buffers and 44.61 ms from ready to display. All eight
gaps over 50 ms were classified as scrollbar fades. Damage and the nearest
swap only suggest which buffer was shown.

Attempt zero carries run metadata. Durations separated by `|` are separate
spans and may overlap. Tab spans were recorded only on `fast` and include
work overlapping the input window, even if it ends after swap. Blank phase
fields mean no matching span recorded. Follow-up covers one second after
each swap. The first-swap GC field extends until the next input. Presentation
uses the first eligible buffer, with pixels checked separately. File bounds
cover the guest document only. Linked-account commits remain unmeasured.

### Reversing the fixture order

`packed` ran 200 before 60 with the direct mask transfer in SDK efd3f2a1f,
Breeze 541be5285 and runtime 71090ae. `trace` ran 60 before 200 with callback
attribution in SDK 5e470c995, Breeze 21f598671 and runtime 3abc2bc. Both used
the same procedure and passed the same correctness and removal checks.

| Build | Habits in run order | Tab display upper ms | First dispatch ms | First display upper ms | First file sync upper ms | Forward / reverse ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| packed | 200 | 200.58 | 26.37 | 73.87 | 179.11 | 39.19 / 66.21 |
| packed | 60 | 184.48 | 26.21 | 80.45 | 145.89 | 39.32 / 70.74 |
| trace | 60 | 187.56 | 23.53 | 67.97 | 195.86 | 45.07 / 72.06 |
| trace | 200 | 207.11 | 22.94 | 64.05 | 149.50 | 65.38 / 64.70 |

The extra frame followed the first fixture in four of four installations.
At 200 first it began 33.27 ms after dispatch and lasted 49.07 ms. This
was earlier than the write confirmation. At 60 second no matching slow
frame appeared. Only one run reversed order and the builds differ.

The `trace` first edit at 60 produced a 57.81 ms frame at +875 ms. Node 0
requested a rebuild after 25.50 ms of work and node 3 after 6.26 ms. The
shell and Habits requests shared one 20.65 ms tree pass. No repeat edit
requested an ordinary rebuild in that window. `rebuild_requests` encodes
node number, start relative to dispatch and duration in milliseconds. Only
`trace` includes these events. The log cannot identify which service inside
the shell changed. The shell can invalidate linked data in the same frame
through `habitsSession.linksChanged()` when its data, Practice or diary changes.

The fourth 200-habit edit still preceded a 147.29 / 128.04 ms collection.
The third edit on `trace` spent 30.05 ms of CPU in 30.13 ms dispatch, with
7.0 ms in release, 7.3 ms in targets and 11.8 ms in layout. This miss had
no corresponding collection. Across all four runs, 37 of 40 repeats met
16.67 ms. Three content gaps exceeded 30 ms across 2,605 frames. All gaps
over 50 ms were classified as fades. Timing instrumentation and changes in
build and fixture order preclude attributing the swipe change to mask packing.

### Why the first fixture redrew after a check-in

On the physical Moto e6 play, `services` recorded a shell rebuild at +840 ms
and a Habits rebuild at +863 ms. Both requests led to one 23.67 ms tree
pass. Only Practice reported a change in the shell. Habits received a linked
update on that same frame. A second instrumented install (`deep`) showed
what happened before those requests. Practice committed an award snapshot
with 17 awards and zero session rows. Its client read a new revision with
unchanged status and alert preference. The shell then invalidated Habits.
These are legitimate awards for the synthetic history. No evidence tied
the refresh to a failed write or to scrolling. The two diagnostics ran with
temporary logging and are useful for attribution, not speed comparisons.

The first fix keeps the new revision but suppresses a Habits refresh only
when both histories are empty, targets and preferences match, and there
is no other pending change. Nonempty histories retain revision checks for
linked edits. Routines now tolerates normal jitter in the one-second host
poll without treating each late poll as a resume. The shell reuses its
poll deadline and only reads the last Practice card when requested.

The earlier interval labeled Diary also included reminder and launcher
calls. The nested probe found only one Diary sample of at least 3 ms during
startup. Attributing the whole interval to the journal was incorrect.

[Individual taps and APK identities](moto-habits-shell.csv) cover isolated
ARMv7 AOT timing builds with offline guest histories spanning 730 days.
Each install ran 60 then 200 habits except `deep`, which ran only 60.
`fixed` uses Breeze 119df64c1, Practice 0614284c and Routines cb3971d.
`schedule` adds Breeze a9e7e17e9, skipping the Android permission and zone
query for a settled inactive schedule outside Profile. Both still check for
incoming launches. Each candidate has one first tap and five repeats per
size. The results are screening samples. Build order was not randomized.

The CSV shell, tree and collection columns show the longest recorded span
of each kind in the second after each swap. Zero means no qualifying span.
The first-to-second redraw count covers the full interval and is unknown
for older logs. A quiet tree count alone misses the first two seconds.
The table below sums recorded shell callback durations per elapsed second
from three seconds after the first swap to one second before the next
dispatch. Only recorded callbacks enter the fraction above 16.67 ms.
Collection durations cover the log after the first swap through the last
check-in. All durations are wall time in milliseconds.

| Build | Habits | Tab display upper | First dispatch | Repeat median | Repeat worst | Shell ms/s | Over 16.67 ms | Longest collection |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| fixed | 60 | 193.7 | 23.61 | 11.9 | 14.14 | 23.91 | 14/28 | 85.6 |
| fixed | 200 | 199.35 | 24.21 | 12.31 | 18.41 | 20.38 | 20/24 | 149.31 |
| schedule | 60 | 204.87 | 25.09 | 12.96 | 14.89 | 20.36 | 4/28 | 46.71 |
| schedule | 200 | 200.63 | 22.22 | 12.66 | 15.47 | 18.44 | 8/72 | 152.6 |

Neither candidate requested another tree between the first and second taps
at either size. In `fixed`, opening Habits at 60 and 200 took 73.94 and
84.06 ms for the first tree, then 50.48 and 47.23 ms for capture. Both
also requested a second tree while establishing the row window. This
navigation cost is separate from editing one day.

The inactive-schedule change reduced recorded shell time per second in
both trials. The number of recorded callbacks varied, particularly at 200.
The slowest `schedule` shell sample at 60 took 54.24 ms. The change did
not consistently speed up dispatch, navigation or durable writes.

All ten `schedule` repeats dispatched within 16.67 ms and all twelve file
sync upper bounds were below 200 ms. Eleven of twelve display upper bounds
were below 100 ms. At 200, attempt 4 took 12.91 ms of dispatch and at most
48.27 ms to swap, but presentation was bounded at 105.93–107.94 ms. The
152.60 ms collection ended 4.06 seconds before that tap. The trace rules
out that collection as its direct cause. It does not explain the roughly
60 ms between swap and presentation. No claim about signed-in workloads
or tail percentiles follows from these two guest runs.

Both candidates passed restart, rejected-save rollback and recovery at
both sizes. Across 655 frames in `fixed` and 650 in `schedule`, the only
gaps over 30 ms were scrollbar fades after motion stopped. The harness
removed each disposable package after its run.

## Collector pauses versus opening the tab

[Collector samples](moto-habits-gc-phases.csv) came from one offline process
per size on the Moto e6 play, with 730 days and four check/undo pairs each.
The diagnostic APK used runtime `3abc2bc` with temporary monotonic phase
probes. Edit numbers start at one. The large-array time is part of tracing
and counts record arrays longer than 4,096 entries. Entries can be shared.

At 200 habits, collection began 364 ms after dispatch started for edit four.
At 60 habits it began 933 ms after dispatch started for edit eight. Both
edits had swapped within 41 ms of input and persisted within 80 ms. A new
gesture could encounter a pause, but neither pause delayed the preceding edit.

| Habits | First tree (ms) | Layout (ms) | Capture (ms) | Second tree (ms) | Tab input to swap (ms) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 76.21 | 10.11 | 47.77 | 41.42 | 170.73–172.73 |
| 200 | 86.29 | 12.84 | 48.60 | 42.97 | 190.51–192.52 |

The second build overlapped presentation on the rendering thread. Adding
all four durations would overstate the wait. Neither trace includes a
collection during opening. These are baseline observations. The comparison below uses individual
device samples.

### Reading Android capture costs

With Android frame timing enabled, `capture_work` breaks an individual
`capture` span into elapsed milliseconds spent in text, image and native
control callbacks. `other_ms` includes scene traversal, CSS shapes, setup,
cache trimming and any time descheduled outside those callbacks. The four
values partition the parent span. They exclude GPU execution and swap.

`labels`, `pictures` and `widgets` count calls, including clipped content.
`mask_attempts` counts text raster attempts, including native button labels
and color retries. It need not equal the number of labels. The collector
joins the summary to the exact monotonic start of the capture. A missing
breakdown means the pair could not be established, so use the parent time
alone. Compare like-for-like builds because timing the callbacks adds work.

### Comparing the collector and the first Habits frame on Moto

[Input and provider samples](moto-habits-provider-costs.csv) pair with the
[collection phases](moto-habits-gc-phases.csv) by APK hash, fixture order
and size. Each run used a fresh offline process per size on the Moto e6 play
with 730 days of history. Display bounds use SurfaceFlinger presentation.
Work columns sum whole spans overlapping input through swap, including
spans that finish later. Missing callback detail means the build did not
report it or a matching span was unavailable. Multiple captures include
any outgoing frames in that interval.

The first two APKs share the same ZX image. With 200 habits and the same
263,501 array entries, [the runtime change](https://git.waozi.xyz/ziran/zx-runtime/commit/cf2c99de333e78b7e186e103fd12107b41c4cab5)
reduced time tracing large arrays from 81.51 to 34.89 ms and the whole
pause from 131.77 to 87.13 ms in one pair. Reversing the order at 200
gave 41.85 ms tracing the same arrays and 96.83 ms overall.
At 60 habits the array subset
fell from 17.74 to 16.18 ms but the pause rose from 47.95 to 85.75 ms.
Page sweeping alone rose from 13.19 to 38.24 ms. Reversing the order gave
41.00 ms at 60, with 13.16 ms sweeping pages. That collection occurred
16.25 seconds after the first edit and visited two large arrays instead
of three. It cannot establish a speedup at 60. The matching-order pauses
started at least 364 ms after dispatch, after both display and persistence.

The separate ARMv7 AOT diagnostic build `e101d093` includes the border,
event lookup and capture timing changes. It has a different ZX image.
These are individual samples of the first Habits scene in milliseconds.

| Habits | First tree | Layout | Capture | Images | Text | Controls | Other | Tab displayed by | First edit displayed by | First edit saved by |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 76.66 | 9.90 | 45.69 | 21.80 | 10.48 | 0.06 | 13.36 | 196.21 | 77.69 | 113.99 |
| 200 | 88.11 | 10.25 | 46.08 | 21.73 | 10.92 | 0.06 | 13.36 | 199.23 | 73.15 | 191.54 |

Each scene had 43 image calls, 29 labels and 18 mask attempts. At 60 the
CSV also counts two outgoing captures and a second tree of 39.75 ms.
All ten repeat edits dispatched within 15.46 ms, displayed within 73.89 ms
and persisted within 78.73 ms. No extra tree or redraw appeared in the
idle interval. Checking and undoing the same day, restarting, rejecting a
write, preserving history and saving again passed at both sizes.

Across 301 frames at 60 and 352 at 200, the 90 ms upward fling at 60 had
one 34.79 ms content gap at offset 1,298. Two swaps occurred in that gap,
with the first 5.09 ms into the interval. The final draw and swap took
6.94 ms. The four other gaps over 30 ms were scrollbar fades after motion
stopped. One run per size cannot establish tail latency.

### Why the icon sheets decoded on the first Habits frame

A temporary resource trace in ARMv7 build `492b3e2c` showed the four
sheet slots going to one 131,072-pixel image and three 46,656-pixel
images. The 512 × 512 UI sheet and 768 × 448 habit sheet came later in
resource order. Both decoded synchronously when first drawn. The calls
took 9.62 and 11.47 ms at 60 habits and 10.64 and 11.29 ms at 200.

[Ziran c75f615d1](https://git.waozi.xyz/ziran/ziran/commit/c75f615d16e071f3fffecb7722e397b055190966)
prioritizes eligible images of at least 65,536 pixels before medium ones.
It retains the four jobs and 786,432 pixels allowed for sheets. Size is a
heuristic. An app with different assets may defer a medium image it needs
soon. Small icons keep their own budget.

[Cold launches](moto-habits-icon-sheets.csv) used three new processes per
size per build, alternating list order within each build. `capture` ran
first, then `sheets`. Both used the same physical Moto, fixture generator,
frame timing and byte-identical sheets. The complete ZX hashes differ.
Compare the individual image callbacks directly and treat total latency
as an observation across builds. The first Habits capture has 65 controls
and 43 pictures. Earlier outgoing frames are excluded from that column.

In the separate [edit and swipe run](moto-habits-provider-costs.csv) with
`3766173c`, all twelve edits appeared within 79.18 ms and persisted within
187.65 ms. Both sizes passed restart, failed-write rollback and recovery.
Of 300 frames at 60 and 352 at 200, four long intervals were scrollbar
fades. One 34.73 ms content gap occurred on the downward fling at 60.
There were two swaps within that gap, the first after 3.37 ms. The last
draw and swap took 7.69 ms. This screen still missed a display interval.

Median times in ms across the three launches per build and size follow.
The display column uses the upper bound for each launch.

| Habits | Build | Image calls | Capture | First tree | Tab display | All display upper bounds |
| ---: | --- | ---: | ---: | ---: | ---: | --- |
| 60 | capture | 19.87 | 42.94 | 76.20 | 193.74 | 202.27, 186.48, 193.74 |
| 60 | sheets | 5.66 | 30.22 | 72.61 | 173.79 | 184.13, 169.01, 173.79 |
| 200 | capture | 23.18 | 47.26 | 86.10 | 211.91 | 211.91, 194.53, 309.85 |
| 200 | sheets | 5.98 | 28.50 | 85.90 | 186.39 | 186.39, 194.93, 184.23 |

The first tree remains the largest measured cost. Its median at 200
changed by only 0.20 ms. These samples do not establish a tail percentile.
