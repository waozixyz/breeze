# Diary and floating Practice CPU work

Run `python3 benchmarks/diary-practice.py` from Breeze. It builds one native
runner with normal O2 host optimization and reuses the production app fixture.
It records revisions and measurements in `diary-practice-results.json`, including
failed/incomplete status. Compiler and runtime failures propagate.

Controls: private Xvfb, network namespace, temporary empty profile, 390×780
viewport, 48 identical two-newline paragraphs (2,544 characters), a 60-frame
warmup, five trials in reversed order on alternate trials. Each mode measures
240 idle scene frames, 80 one-character native paragraph replacements plus a
frame, and 30 forced full scene updates. The initial paste happens once; typing
publishes only the active paragraph, matching the host editor protocol.
Modes are Diary alone, Diary with ticking meditation, and Diary with paused
meditation. The active paragraph is restored after each mode, and every Diary
field's text is checked against its initial snapshot. Frames advance a controlled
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

Both this script and the close regression force rebuilding their small wrapper
runner because they share the normal `build/ziran-ui` path. This prevents either
test from accidentally executing the other's cached entry loop.
Coordinate exclusive use of that path before running either script. A managed
TMPDIR is required; the benchmark compiles with one job and removes its private
profile on exit. Completion also requires all 45 unique sample groups, stable
source/compiler fingerprints and exact preservation of all Diary field text.
`benchmark_inputs.py` resolves module locks/local-link overrides and SDK support
modules, walks their source/submodule bodies, and emits compact scope digests
plus changed workload paths. Unrelated docs/tests and build trees are omitted.
Run `python3 -B benchmarks/check-evidence.py` for offline evidence checks.

See [Moto verification](moto-practice.md) for passive code207 evidence, the
current native provider compilation blocker and the incoming-build exercise.
The current results JSON is a failed attempt with zero measurements, not the
previous successful timing dataset. No phone or native runtime pass is claimed.
