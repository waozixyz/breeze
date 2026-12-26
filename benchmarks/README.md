# Diary and floating Practice CPU work

Run `python3 benchmarks/diary-practice.py` from Breeze. It builds one native
runner with normal O2 host optimization and reuses the production app fixture.
It records revisions and measurements in `diary-practice-results.json`, including
failed/incomplete status. Compiler and runtime failures propagate.

For a new measured candidate, supply `--output NAME.json`, for example
`python3 -B benchmarks/diary-practice.py --trace-input --output diary-practice-next-trace.json`.
The filename must be a simple JSON basename within `benchmarks`. An explicitly
named existing path is rejected before build/run. Without `--output`, an occupied
default filename gets the first unused numbered suffix, such as
`diary-practice-results-1.json`, so the documented command remains usable.
`BREEZE_OUTPUT` prints the selected name. Exclusive creation also rejects a
collision at write time. Earlier evidence is preserved.

The [retained CSS candidate comparison](diary-practice-retained-css.md) records a
second complete instrumented run at SDK `82006c946`. It did not demonstrate a
Breeze lag improvement: ten retained binding-frame events still took 63–71 ms,
and the input-triggered tree pattern remained unchanged.

### Where typing and timer updates spend time

The [standard editor run](diary-practice-standard-editor-results.json) used
the ordinary editor with `input-trace-v2` timing probes. All 45 groups and
1,200 input samples passed the content, source, compiler, runtime and runner
checks. The ordinary runner was restored. These data identify where to look
on Linux. Physical Android presentation requires a separate test.

| Standard editor stage | Samples | Median duration | Tree refresh | Binding refresh | Layout | Apply and redraw |
|---|---:|---:|---:|---:|---:|---:|
| Input with a tree refresh | 45 | 111.65 ms | 107.71 ms | 0 | 0.53 ms | 3.10 ms |
| Frame with a retained binding | 10 | 65.89 ms | 0 | 61.04 ms | 0.49 ms | 3.08 ms |

Each trial refreshed the tree on characters 1, 34 and 68. Character 68
triggered two passes in all 15 trials. A timer tick occurred on characters
8 and 68 in each ticking trial. The five double refreshes that overlapped
with a tick had a median combined duration of 270.73 ms. The worst reached
283.88 ms. The following groups are disjoint. For each edit, sum input and
frame time and subtract the 60 Hz budget, counting only positive excess.

| Observed work | Over budget | Total excess |
|---|---:|---:|
| Tree refresh without retained binding | 40 | 5,067.33 ms |
| Tree refresh and retained binding | 5 | 1,273.17 ms |
| Retained binding without tree refresh | 5 | 254.76 ms |
| Neither | 4 | 10.51 ms |

This accounts for 54 slow samples. The 45 with a tree refresh account for
96.0% of total excess. This fraction includes any other work in those same
samples. It is not an estimate of the improvement from removing one pass.
One earlier attempt was excluded because both the compiler executable and
its module binding source changed during the run.

### Experimental wrapping

The [measured wrapping experiment](diary-practice-measured-rows-results.json)
preserves the original `input-trace-v1` capture with extra timing fields for
active stages. The native host measured actual editor rows. The UI module
requested this check on eligible edits. Both were local experiments during
capture. The recorded Git revisions identify the starting trees. See the
source fingerprints for the measured inputs. The experiment also added timing
probes, so it cannot isolate the wrapping change.

| Input or frame stage | Samples | Median duration | Tree refresh | Binding refresh | Layout | Apply and redraw |
|---|---:|---:|---:|---:|---:|---:|
| Input with a tree refresh | 39 | 209.36 ms | 204.37 ms | 0 | 1.22 ms | 3.04 ms |
| Frame with a retained binding | 10 | 70.82 ms | 0 | 66.60 ms | 0.55 ms | 3.40 ms |

The experiment and the retained CSS run each had 52 of 1,200 input and frame
samples over 16.67 ms. Inputs with tree refreshes fell from 45 to 39. Tree
passes rose from 65 to 73, including 34 inputs with two passes. The document
retained all 97 fields and 2,544 bytes across 15 trials. No typing speedup
is established. This Linux measurement excludes physical Android presentation.

All 39 inputs with a tree refresh exceeded the threshold. Ten other samples
had a retained timer update. Three exceeded the threshold without either
event. Every trial rebuilt twice at zero-based samples 38 and 74. Four also
rebuilt twice at sample 0. The median input stage took 0.038 ms without a
tree refresh, 94.08 ms with one and 214.59 ms with two. These measurements
do not identify why the runtime requested another pass.

### Collect and check stage timings

The opt-in `python3 -B benchmarks/diary-practice.py --trace-input` is a distinct
instrumented verification (`input-trace-v2`). It writes
`diary-practice-instrumented-results.json` and preserves the ordinary result.
For all 1,200 input samples it separates native input and subsequent frame wall
time, records actual `zx_ui_tree_refresh` calls in each stage, retained binding
attempts/successes/rebuild returns, ordinary frame callback requests and their
mounted node IDs, and the pending-refresh/editor-deadline state after input.
`zx_ui_update_count` is retained in aggregate rows but also counts restyles;
it must not be relabeled as the number of full trees. Callback result codes are
idle/paint/scroll/layout/rebuild = 0–4; UI results are unchanged/changed/pixels =
0–2. Binding mode -1 means no attributed attempt (for example covered by an
ancestor or superseded by an ordinary request). Shared callbacks are marked
ambiguous rather than assigned to a guessed node.

Every input and frame now records explicit stage timings, including zeroes.
`tree_ms` times `zx_ui_tree_refresh`. `bindings_ms` times binding attempts
with an attributed result. `layout_ms` times the outer `bundle_layout_all`
call, including nested layout. `controls` counts each `layout_input` visit
during layout, including remeasurement. `submissions` counts `platform_apply`
calls. `submit_ms` includes their time and time in `platform_redraw`. Spans
are inclusive and may overlap. Each column in `input_phase_medians` takes
the median over selected stages, even when a stage performs multiple passes.
Do not add the medians. Run `python3 -B benchmarks/check-evidence.py` to
recompute the table from the recorded inputs and check the phase guards.

The trace uses link wrappers and fixed counter buffers; it does not change app
or SDK sources. It emits rows after each complete input group, outside timing.
It pre-touches the buffers outside timing and requires a forced tree-refresh
calibration receipt before trials, rejecting a wrapper that never intercepts.
The extra counter reads and stage clock affect this variant's timing, so its
numbers are not a direct before/after comparison with the ordinary workload.
Slow-sample summaries use 16.667 ms as a diagnostic threshold and report
overlapping observed categories, without attributing uncounted time to a cause.
Counts describe scene work, not presented frames or physical input latency.
The trace still requires the full 45-row matrix and complete content/provenance
guards. Do not run either variant until its own build/sampling slot is released.
`input-trace-test.c` exercises the actual counter wrappers with native-host stubs;
it supplies no app benchmark measurements. Build it with the SDK `src` include
path and run the temporary executable from managed TMPDIR during the test slot.

Controls: private Xvfb, network namespace, temporary empty profile, 390×780
viewport, 48 identical two-newline paragraphs (2,544 characters), a 60-frame
warmup, five trials in reversed order on alternate trials. Each mode measures
240 idle scene frames, 80 one-character native paragraph replacements plus a
frame, and 30 forced full scene updates. The initial paste happens once; typing
publishes only the active native field, matching the host editor protocol.
Modes are Diary alone, Diary with ticking meditation, and Diary with paused
meditation. The active paragraph is restored after each mode, and every Diary
field's text is checked against its initial snapshot. Initial fields must
reconstruct all 2,544 bytes, including every empty line, and 48 paragraphs;
the check permits a multiline field or separate line fields. Frames advance a controlled
60 Hz logical clock without sleeping. Reported wall median/p95 and process CPU
measure app/native input-to-scene work, not physical display latency, Android
EditText, GPU presentation throughput, thermal behavior or battery drain.

The first workload was invalid: it republished the whole document into the
active paragraph after RichEditor split the initial paste. That progressively
duplicated text. Its partial numbers are not a baseline or comparison.
It exposed a real renderer limit: a CSS box at (16, -18070), 358×18762 pixels,
failed the 16384-pixel raster limit and terminated the frame. The exact geometry
is retained in Ziran's `tests/gpu_scene_test.c`. That regression also checks
tall/wide and area-limited boxes, rounded edges, gradients across tile edges,
transforms, capture densities, cache identity and offscreen allocation.

Ziran now samples visible tiles from the full CSS geometry when a box exceeds
the single-raster limits, preserving full document contents and styling.
No production Breeze optimization was applied by this benchmark change.
Measurements use the coordinator's current dependency and performance changes;
revision IDs and source hashes in the results describe that checkout. They do
not establish a before/after improvement or predict phone performance.

Coordinate the heavy build slot before running. A compiler-process preflight
now reads `ps` metadata and rejects a visible competing build or an unreadable
process table before app checking or host work. It never stops another process.
This is one observation, not continuous isolation monitoring; the coordinated
window must remain exclusive through sampling. It does not rely on permission
to dereference `/proc/PID/exe`. The benchmark then forces a
normal `build/ziran-ui` rebuild to remove the previous shared test wrapper,
then compiles its own temporary runner in managed TMPDIR. It uses one build
job for both host and provider compilation and removes that runner and its
private profile on exit. `app.tsx` is checked inside the captured run before
any host build. Dynamic entry
point checks verify the ordinary runner remains unwrapped, while pre/post
fingerprints verify the compiler, C compiler and both runner binaries remain
stable. Receipts outside the measured sections hash the resident application
image and loaded native library files. Initially loaded libraries must retain
their hashes; any lazily loaded libraries are retained in the final receipt.
Completion also requires all 45 unique sample groups, stable source inputs,
a nonblank ticking/paused player and exact preservation of all Diary text.
`benchmark_inputs.py` resolves module locks/local-link overrides and SDK support
modules, walks their source/submodule bodies, and emits compact scope digests
plus changed workload paths. Production images, audio, model/binary resources,
`.mk`/`.in`/`.generic` inputs and native build scripts are included. Unrelated
docs/tests, audit reports, module maintenance tools and build trees are omitted.
SDK `src/platform/android/` is excluded from this Linux workload; shared
platform code and compiler Android target backends remain covered.
SDK compiler tools remain included; audited native manifests and C includes
in the resolved module set do not reference module `tools/` paths.
Run `python3 -B benchmarks/check-evidence.py` for offline evidence checks.
`content-guard-test.c` includes the actual benchmark content guard and verifies
controlled textarea preservation with an empty uncontrolled-field cache,
pending native input, and rejection of inactive-text, missing-field and ID corruption.

The freeze must cover Breeze `app.tsx`, `src/`, `assets/`, provider C files,
app configuration/locks/local links, fixture and harness; every recursively
resolved module's production source/assets/configuration; SDK `src/`, its
Makefile and native/compiler-cache/runner build tools; and the SDK compiler
binary. Both host outputs are exclusively reserved while this run rebuilds
them. Do not edit or rebuild these inputs between the initial and final
fingerprints. Documentation and excluded test/tool files can change freely.
No native/AOT profile, launch injection, compiler flag override or library
injection is accepted from the environment; profile overrides are checked
unset and the app receives a fresh temporary empty profile. Use the ordinary
SDK `run` execution path with its default interpreter/backend behavior.

Reserve up to eight minutes with no concurrent heavy work: earlier two-host
rebuilds took about 140 seconds, followed by a 300-second fixture/run timeout
and hashing/cleanup. Start only after coordinated compiler d/e work is released
and before the JSON lane mutates dependencies. Existing Linux `run` passes
the image through a memory file but resolves providers on disk; it is not an
independent immutable snapshot of every execution input. `package` also emits
AOT code, so it has not been substituted for this workload. A verified capture
of an equivalent isolated normal-run input set is not yet available.

See [Moto verification](moto-practice.md) for passive code207 evidence, the
native attempts, instrumented attribution and incoming-build exercise.
The ordinary results JSON contains all 45 rows from 16:16:52–16:20:36 UTC,
with exact preservation of 97 fields reconstructing the 2,544-byte document
across 15 trials. SDK `fb9fb5c6d`, compiler source `6f58cd1`, compiler binary
`90485fe6…`, Entity `46b2165` and Grants `2ee2dfb` were used. Captured dirty
SDK/compiler bodies are covered by the source digests; commit IDs alone do not
describe them. Sources, compiler, C compiler, runners, resident image and
initially loaded libraries stayed stable with no drift. The ordinary runner
remained unwrapped and scratch cleanup passed.

**This is an overlapped timing observation, not an isolated baseline.** A Grants
native compile ran alongside the fixture runtime at 16:20:09 UTC. The initial
`/proc/PID/exe` scan skipped inaccessible entries and did not establish a quiet
machine. The JSON's post-run `timing_isolation` annotation retains the saved
`ps` receipts; its original `complete` flag describes workload/provenance/content
gates, not timing isolation. Measurements and original hashes are unchanged.
Input-plus-frame median-trial p95 was 8.09 ms Diary, 65.29 ms ticking and
14.01 ms paused; forced scene-update median-trial p50 was 96.61–107.47 ms.
These observations identify work to trace, but do not attribute a product root
cause or prove phone performance. End lifecycle/latency remains separate.

The 15:35 preflight failure remains in commit `1f34b6e30`, and the 15:53 native
provider failure remains in `53505e141`. The process preflight correction is
prospective and has offline regression coverage; it was not present in the
ordinary run.

The separate 16:38:49–16:42:08 UTC instrumented run completed all 45 rows and
1,200 inputs, with stable pre/post sources, compiler, libraries/image, runners
and complete content. Its native unit test and live interception calibration
passed. Input spikes at samples 0/33/67 perform full trees inside native text
replacement. Ticking adds ten successful retained binding/layout frames,
64.81–71.82 ms each, with zero failed bindings, ordinary frame rebuild requests
or frame-stage full trees. Ticking median-trial input p95 is 67.31 ms; the largest
spikes combine over 200 ms input work with about 68 ms retained frame work.
The [full report](moto-practice.md#instrumented-linux-verification--16381642-utc)
separates measured stages from internal source hypotheses and lifecycle limits.
No competing compiler was observed in preflights/two process samples; this is
not continuous isolation proof, and the 32-CPU host load was about 25–27.
The build slot was returned immediately. No app optimization, phone action,
installation, release, before/after improvement or CI pass is claimed.

# Habits scrolling on the Moto e6 play

The [icon sheet comparison](moto-habits-refill.md#why-the-icon-sheets-decoded-on-the-first-habits-frame)
records [12 cold launches](moto-habits-icon-sheets.csv) on the Moto. Median
tab display upper bounds fell from 193.74 to 173.79 ms at 60 habits and
from 211.91 to 186.39 ms at 200. The diagnostic builds used identical icon
sheets and different ZX images. The [input samples](moto-habits-provider-costs.csv)
separate tab opens from edits. The final offline run passed restart and
failed-save recovery, with one 34.73 ms content gap during a fast fling.
The Android change is in [Ziran c75f615d1](https://git.waozi.xyz/ziran/ziran/commit/c75f615d16e071f3fffecb7722e397b055190966).

Use two isolated, debuggable APKs with package ID `xyz.waozi.inbx`, the first
from 2.3.1 and the second from the candidate. Check that the USB Moto is free,
unlocked and on its 720 × 1560 portrait display. With the standard English
first-run layout, run the following from Breeze.

```sh
nice -n 15 python3 -B benchmarks/moto-habits.py --runs 3 "$baseline" "$candidate"
```

The script takes the Moto lock, checks the physical serial and refuses an
existing test package. Each installation gets a fresh guest profile. It writes
only the disposable guest's Habits document, verifies the fixture digest,
checks the foreground package before input and removes the test install on
exit. The deterministic 730-day sample has 26,356 completed days across 60
habits and 87,833 across 200. The Linux model benchmark has denser histories.

Each 200 ms swipe covers 700 physical pixels. The script reads the app's
SurfaceView presentation times before the swipe and 1.5 s after input ends.
It excludes old, duplicate and pending frames and waits a further 1.8 s before
the reverse swipe. `over_50_ms` counts presentation intervals over 50 ms
within each observation window. The window can include settling and idle
frames. This measures neither continuous motion nor the time until a specific
check mark appears. Runs with fewer than three frames abort.

## Moto results, 24 December 2026

The Moto e6 play ran 2.3.1 and the candidate at 5596b2509 in alternating
order, three pairs total. The current app used locked packages, no local
package links and the shared SDK compiler with development edits. It was
built for ARMv7 with AOT. Both original APKs were repackaged for the same
disposable app ID. SHA-256 before repackaging was
`3292e43180f12d381ff3e41bb3434bf7878d159a7d87d87b8bac35df11fe8228` for
2.3.1 and `0357e65985e624947ec2aead119cac0ca25c99396ec04736b02086d1c67a5b60`
for the candidate.

Each pair of numbers below is the upward swipe followed by the downward swipe.

| Run | Build | Habits | Frames | Gaps over 50 ms | Longest gap in ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | 2.3.1 | 60 | 11 / 18 | 10 / 17 | 103.97 / 225.11 |
| 1 | 2.3.1 | 200 | 10 / 22 | 9 / 2 | 277.00 / 415.59 |
| 1 | Current | 60 | 66 / 81 | 3 / 0 | 363.73 / 17.48 |
| 1 | Current | 200 | 71 / 75 | 3 / 1 | 329.08 / 415.64 |
| 2 | 2.3.1 | 60 | 12 / 18 | 11 / 15 | 121.34 / 242.44 |
| 2 | 2.3.1 | 200 | 11 / 22 | 10 / 2 | 104.14 / 398.37 |
| 2 | Current | 60 | 66 / 80 | 3 / 0 | 363.79 / 17.64 |
| 2 | Current | 200 | 68 / 92 | 3 / 0 | 363.67 / 17.58 |
| 3 | 2.3.1 | 60 | 11 / 23 | 10 / 16 | 104.04 / 415.61 |
| 3 | 2.3.1 | 200 | 11 / 24 | 10 / 2 | 104.10 / 415.65 |
| 3 | Current | 60 | 61 / 81 | 1 / 0 | 606.33 / 34.65 |
| 3 | Current | 200 | 67 / 82 | 3 / 0 | 363.64 / 34.70 |

At 60 habits the count over 50 ms fell from 79 to 7. At 200 it fell from
35 to 10. The candidate missed the zero-gap goal, with a worst interval of
606.33 ms compared with 415.65 ms for 2.3.1.

In a separate candidate run, the first gap over 50 ms on the upward swipe
began 820 ms after the shell input command returned with 60 habits and 813 ms
with 200. SurfaceFlinger timestamps alone cannot show whether the list was
still moving then. After a tap, the first frame appeared at least 221 ms and
533 ms after the respective commands returned. Both guest profiles gained
one saved day. This probe did not time the check mark or the disk write.

## Moto follow-up with GPU and input timing

On 24 December 2026, the Moto e6 play on Android 9 ran the local ARMv7 AOT
build of Breeze `86c803636`, Habits `49ef03d` and Ziran `ff48e150b`. The build
used the current sibling checkouts, including SDK development edits. Its APK
SHA-256 was `772adbccf8c62350adbebad6fd0e04fed25011bec7e51b9d9bac77791122f56c`.
The diagnostic flags add logging overhead. This was one pair of swipes per
history size, separate from the three earlier pairs.

| Habits | Frames up / down | Only intervals over 50 ms, up / down | Repaint area after each interval | Three taps to EGL swap, upper bounds |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 75 / 66 | 398.35 / 415.59 ms | 10 × 179 px | 104.8, 88.5, 95.3 ms |
| 200 | 74 / 75 | 398.25 / 415.71 ms | 10 × 56 px | 95.9, 79.9, 88.4 ms |

All four long intervals ended with a narrow rectangle at x = 661, where the
scrollbar fades after 400 ms of rest. The nearest preceding GPU swap finished
3–14 ms before each presentation. No gap over 50 ms coincided with list
movement in this run. The earlier 606 ms interval had no damage trace and
cannot be classified retroactively.

The runtime received each tap and began dispatch within 5.4 ms. The slowest
input-to-swap interval was 102.7–104.8 ms. The check starts on finger lift
and ends when EGL returns. Physical display time and the precise disk write
time remain unmeasured. Each of the six taps replaced the history file by the
two-second check. After three taps on the same cell, exactly one completion
had changed in each synthetic profile. The fixtures had settled before the
swipes and taps, so this run does not measure a tap during initial loading.

Build and run from Breeze with a free, unlocked Moto. The disposable debug
package has no Internet permission. The script saves process-specific input
logs and JSON under the timing directory and prints swipe results to stdout.

```sh
nice -n 15 env ZIRAN_BUILD_JOBS=4 ZIRAN_ANDROID_JOBS=4 \
  ZIRAN_ANDROID_ABIS=armeabi-v7a ZIRAN_ANDROID_EXECUTION=aot \
  ZIRAN_ANDROID_SIGNING=debug ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbx \
  ZIRAN_ANDROID_VERSION_NAME=2.3.3-timing ZIRAN_ANDROID_VERSION_CODE=233 \
  ZIRAN_ANDROID_INPUT_TIMING=1 ZIRAN_ANDROID_FRAME_TIMING=1 sh android/build.sh build
nice -n 15 python3 -B benchmarks/moto-habits.py --timing build/tick-latency build/breeze-timing.apk
```

To check variation on a single build, use a new timing directory. Each pair
checks and undoes the same day, ending on the original state. The first tap
per launch is excluded by default. Use `--first` to summarize those taps separately. Two runs of eight pairs give 30
settled taps. Percentiles use nearest rank. Each stage has its own median,
so stage medians need not add up to the median total. The next presentation
is an estimate and may show a previously queued buffer.

```sh
python3 -B benchmarks/moto-habits.py --habits 60 --pairs 8 --runs 2 --timing build/tap-repeat build/breeze-timing.apk
python3 -B benchmarks/moto-checkins.py build/tap-repeat/habits-60-*.json
python3 -B benchmarks/moto-checkins.py --first build/tap-repeat/habits-60-*.json
```

## Moto startup, check-ins and long flings

On 24 December 2026 the Moto e6 play ran the offline ARMv7 AOT diagnostic
build `2.3.4-timing` from Breeze `08c13f0dd`, Habits `5695a40` and the local
SDK with development edits. APK SHA-256 was
`19a8f6b1df6c949636664f61256751a1a49bbbe63ad9c7a52c4812622dc16ad6`.
Breeze 2.3.4 already pins `49ef03d`, which contains the scrolling and
check-in changes. The subsequent Habits commit changed tests and documentation.

One process start per synthetic two-year history, with the Habits tab tapped
0.90 and 1.02 seconds after the first successful app swap, respectively.
The first check-in followed the tab presentation by 0.88 and 1.38 seconds.
Three more taps toggled the same cell after at least 15 and 25 seconds of
idle preparation. Each saved completion set matched the expected state.

| Habits | Recorded days | Tap to tab frame | Waiting for dispatch | Dispatch | First check-in frame | Later frames | First durable save | Later durable saves |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 26,356 | 3.06 s | 2.32 s | 623 ms | 210–212 ms | 82–104 ms | 469–521 ms | 200.51–332.10 ms |
| 200 | 87,833 | 14.06 s | 12.34 s | 1,565 ms | 147–149 ms | 97–107 ms | 877–1,161 ms | 451.78–877.76 ms |

Times start at Android finger lift. Frame estimates use the first SurfaceFlinger
presentation after the input's successful EGL swap. Clock bounds do not identify
which pixels reached the panel. An older buffer may still be queued. The save
interval starts with the temporary file observed before rename and ends when
the observer obtains the directory lock after the writer and confirms directory
sync. Later columns span all three trials. All eight save intervals exceeded
200 ms. Three of the six later frame estimates exceeded 100 ms.

The largest delay occurred before input dispatch. Linux measurements in
[Habits](https://git.waozi.xyz/waozi/habits/src/commit/3a8e53cc2ee2e1fcac84020b5b766a8023ff979e/benchmarks/README.md#startup-with-two-years-of-check-ins)
identified the two JSON reads, validation and award recount as major costs.
The phone trace alone cannot divide that wait among startup services.
For saves, `data/snapshot.ts` reuses encoded pages but still assembles the
entire document. `data/store.ts` submits a conditional replacement to storage.
At 200 habits the temporary file first appeared more than 450 ms after every
settled tap. Optimizing only the final sync would leave that delay in place.

Each history got one pair of 700 px swipes in 200 ms and one pair of 1,050 px
flings in 90 ms. Every normal-swipe gap over 50 ms ended with a 10 px wide
scrollbar repaint. The 60-habit upward fling had two wider repaints after
121.28 and 104.02 ms. Both 200-habit flings had no such gaps. Damage is from
the nearest preceding swap. These samples do not establish a frequency.

With the guest directory read-only, both sizes showed a temporary check,
then cleared it and displayed the save error. The history digest stayed
unchanged. After restoring write access the control edit and undo succeeded.
The 200-habit rollback check ran separately after correcting the detector to
ignore the focus ring that remains on an unchecked day.

Use the build flags above with version `2.3.4-timing` and code `234`. The
observer needs the Android NDK. `--habits 60` or `--habits 200` selects one
history. Add `--rollback-only` to `--timing` to isolate a failed save.
`python3 -B benchmarks/moto-habits-test.py` checks the analysis offline.

### Startup after sharing the history index

The first change read compact v1 day rows directly and reused calendar work
while counting achievements and coins. With Habits `0ebaf83`, the early tap
reached a tab frame in 0.66 s at 60 habits and 2.06 s at 200. The second
change shared the overview's day index with awards and skipped a second read
when the same store reported an unchanged document version. Other layouts
still use the full v1 reader. Stores without a version still read the file.

The final offline timing build used Breeze `5cd06241e`, Habits `3a8e53c`
and the local SDK and sibling sources. Its APK SHA-256 was
`8d91c6e9c084abf9d93c3b22b249d1783bfaab329c01ad82a073c3a651cd7a15`.
Each size had one fresh process start on the same Moto. The taps came 0.98 s
and 1.01 s after the first app swap, followed by check-ins 0.95 s and 1.42 s
after tab presentation. Times below use the same estimates and save bounds
as above. The samples show a shorter delay opening the tab. They cannot
establish how often a slow frame or save occurs.

| Habits | Tap to tab frame | Waiting for dispatch | Dispatch | First check-in frame | Later frames | First durable save | Later durable saves |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 512–514 ms | 3.75 ms | 398 ms | 126–129 ms | 97–103 ms | 349–428 ms | 201–341 ms |
| 200 | 1,033–1,036 ms | 121 ms | 787 ms | 171–174 ms | 86–117 ms | 1,030–1,430 ms | 440–786 ms |

All eight toggles persisted correctly. Both failed writes rolled back, showed
a dismissible error and left the history unchanged. Editing and undoing after
restoring write access also passed. At 200 habits the first check-in frame
was slower than in the baseline run. Every save still exceeded 200 ms.
The 60-habit upward fling had two content gaps of 173 and 121 ms. All other
gaps above 50 ms were scrollbar fades.

### Incremental check-in saves

On the same offline Moto, a large local history now has a separate, immutable
base. The first edit writes that base and conditionally replaces the original
document. Subsequent edits reuse the base. The observer times the final
commit, reads the base independently, checks its digest and reconstructs the
saved completion set. The bounds and frame estimates above still apply.

In the first trial the app submitted repeat writes during input dispatch.
APK `1f5583503ce45132fd89d58daa8bb6ec7df6072a7ae2a4249bbc179b9acda770`
used the new guest store before the signed-in order fix in Habits `f80708f`.
All six later saves finished within 83 ms, but five of their six frame
estimates exceeded 100 ms. Initial conversion took 649–661 ms at 60 habits
and 1,239–1,254 ms at 200. All eight toggles matched. The 60-habit rollback
and undo passed. At 200 the observer could not correlate the control tap
after rollback. It now waits for the original input to reach a successful
swap and rejects multiple new events.

The second trial used Habits `73c6b36` and delayed every write for a preview
frame. APK `fbf9f0362929ddf331672d3f27f3dfc2391578fde165bbb79510b2f6cc32ce47`
used the shared SDK and local sibling sources, as did the first. Both trials
used one start and three repeat taps per size. The table gives the range of
frame estimates and the **upper bounds** for confirmed repeat saves.

| Submission | Habits | Repeat frame | Repeat save upper bounds | Main file after four taps |
| --- | ---: | ---: | ---: | ---: |
| Immediate | 60 | 93–122 ms | 53, 60, 72 ms | 33,738 bytes |
| Immediate | 200 | 106–133 ms | 44, 39, 83 ms | 109,959 bytes |
| Delayed | 60 | 93–122 ms | 132, 109, 181 ms | 33,738 bytes |
| Delayed | 200 | 91–158 ms | 240, 116, 197 ms | 109,959 bytes |

After the second trial's four toggles at each size, the probe force-stopped
and reopened Breeze. Both histories stayed intact through a failed save,
dismissal of its error, a control edit and undo. Content gaps on 60-habit
flings reached 104 and 191 ms in the first trial and 122 and 226 ms in the
second. Neither 200-habit run had a content gap over 50 ms. The samples do
not estimate the frequency of stalls or signed-in performance.

Habits `a84cf19` keeps immediate submission for small edits. Deferral gave
no consistent display improvement and increased the time to a confirmed
save. First conversions and large documents still preview before encoding.

On Linux the final Habits revision passed six alternating `tick-rows.ts`
runs with 730 rows per habit. At 60 and 200 habits median repeat receipts
took 1 and 3 ms respectively. Cold receipts took 30–37 and 109–153 ms.
All runs verified ordering, rollback and zero blank rows. These times end
at the storage receipt or model update and exclude screen presentation.

### Native storage comparison on 24 December 2026

Breeze `46f68084b`, Habits `a84cf19` and Ziran storage `25db16c` ran with
local development links. The offline Moto timing APK and the ARM64 development
build contained the same portable image, SHA-256
`4fbbf9bcd9b43129abf262bc148bd6017aeb1d802c84dfbc0dd70723bddbe2a3`.
The Moto APK was `364819844b7aae1606ca9e9e0642fac2c9a931c2aa540a909fce65c626993f12`.

Each synthetic guest history had one cold start and four taps. Times below
are milliseconds from finger lift. The table uses the same presentation
estimates and directory sync bounds as above.

| Habits | Tab frame | First checkmark frame | First durable save | Repeat frames | Repeat save upper bounds |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 518–520 | 124–126 | 440.63–449.40 | 94–111 | 37.44, 44.87, 28.59 |
| 200 | 928–930 | 148–150 | 1,204.45–1,218.90 | 103–124 | 46.01, 37.72, 42.56 |

All eight saved completion sets matched. The first conversion still exceeded
200 ms at both sizes, especially with 200 habits. The earlier immediate run
used a different Habits revision, so the two phone runs cannot isolate the
storage change. In six alternating Linux runs, cold receipts took 24–29 ms
and 92–119 ms respectively. Median repeat receipts stayed at 1 and 3 ms.

Both histories survived a forced stop, restart, failed save, alert dismissal,
control edit and undo. The 60-habit upward fling had two 121 ms content gaps.
At 200 habits no content gap exceeded 50 ms. The longer waits before scrollbar
fades are excluded. Signed-in histories and interruption during conversion
remain unmeasured.

### Background history preparation and first saves

Breeze `53ac8be80`, Habits `dec0130`, storage `337b9ac`, SQLite `578dc31`
and the local Android host from Ziran `f01a89083` were measured with sibling
source links. The offline ARMv7 Moto timing APK and ARM64 development build
236 had the same portable image. Its SHA-256 was
`8c98aba2155255cff64af5aeea9a1988c497ded1b2418f580ebaeb3f00bb5b4a`.
The timing APK was `9a7c71048dd776fd6f6a30949630ba6302ee43fe74f6248fc21225fef8d4b254`.

The native worker streams and hashes the existing day rows while the list
opens. The first edit journals the new head and the pending snapshot rename.
One earlier trial also journaled every subsequent one-file write, taking up
to 204 ms at 60 habits. Build 236 uses a single atomic replacement for those
writes. The observer confirms directory sync after the JSON replacement.
The first SQLite commit happens earlier, so the observer gives only an upper
bound for the first durable edit. Times start at finger lift and exclude the
preparation already completed. First taps came 0.93 and 1.00 seconds after
the tab frame. Each size has one first tap and three repeat taps.

| Habits | Tab frame, ms | First checkmark frame, ms | First save upper bound, ms | Repeat frames, ms | Repeat save upper bounds, ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 509–512 | 176–179 | 291.50 | 95–112 | 88.56, 64.42, 29.07 |
| 200 | 937–940 | 141–144 | 257.26 | 106–135 | 45.23, 48.24, 41.35 |

Both first-save upper bounds fell from the previous run. Neither establishes
that the 200 ms target was met. The 60-habit first frame was slower, and
only one of the eight estimated checkmark frames was under 100 ms. The Linux
selector measurements alone do not predict frame time on this phone.

A separate Linux check used synthetic signed-in accounts with 730 rows per
habit, a fresh sync outbox and no network. Reading took 155 and 245 ms at 60
and 200 habits. Submitting the first edit immediately after that read took
16 and 68 ms, and the durable receipt arrived at 19 and 69 ms from submission
start. Both edits reopened and were queued for upload. This is one sample
per size. The storage tests also killed a fixture writer immediately after
the SQLite commit and after the snapshot rename. Both recovered, and a newer
document survived replay.

On the Moto all eight toggles matched the expected completions. Both profiles
survived a force-stop and restart, a refused save with rollback, dismissal of
the alert, a successful check-in and undo. Only the 60-habit flings showed
content gaps above 50 ms, at 104 ms up and 190 ms down. The harness removed
the disposable package after testing.

### Habits edge reversals on the Moto e6 play

[Per-run results](moto-habits-edge-results.json) use the offline ARMv7 AOT
`moto-habits.py --timing` fixtures above. The test also sampled input dispatch
after each gesture. Each row is one run, with time between gestures to settle.
The builds used the working tree for the listed Breeze dependency updates.

| Breeze | Habits | Upward fling gaps above 50 ms with content damage | Estimated first checkmark |
| --- | ---: | --- | --- |
| 709330354 | 60 | 139 ms | 137–139 ms |
| 555db9b80 | 60 | 69, 104, 156 ms | 110–112 ms |
| 6d1dbfddf | 60 | None, longest interval 34.65 ms | 111–113 ms |
| 6d1dbfddf | 200 | 208, 225, 52 ms | 113–115 ms |
| b86612c63 | 200 | 87, 156 ms | 296–298 ms |

The [earlier 60-row run](moto-salutation-start.md#independent-habits-check)
had a 173 ms gap. On the last 200-row run, the reverse fling also had a
208 ms interval ending with wide damage after the scrollbar fade. This may
include idle preparation. The first write took 220–235 ms and three repeat
checkmarks had presentation estimates below 100 ms. All runs passed the
restart and forced write failure checks. The 60-row result predates the
last change to long lists. These samples do not establish consistent latency
or cover a finger reversal mid-fling.
