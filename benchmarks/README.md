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

Coordinate the heavy build slot before running. The benchmark first forces a
normal `build/ziran-ui` rebuild to remove the previous shared test wrapper,
then compiles its own temporary runner in managed TMPDIR. It uses one build
job and removes that runner and its private profile on exit. Dynamic entry
point checks verify the ordinary runner remains unwrapped, while pre/post
fingerprints verify the compiler and both runner binaries remain stable.
Completion also requires all 45 unique sample groups, stable source inputs,
a nonblank ticking/paused player and exact preservation of all Diary text.
`benchmark_inputs.py` resolves module locks/local-link overrides and SDK support
modules, walks their source/submodule bodies, and emits compact scope digests
plus changed workload paths. Unrelated docs/tests and build trees are omitted.
Run `python3 -B benchmarks/check-evidence.py` for offline evidence checks.

See [Moto verification](moto-practice.md) for passive code207 evidence, the
native attempts, current provider/compiler blocker and incoming-build exercise.
The current results JSON is a failed attempt with zero measurements, not the
previous successful timing dataset. The latest run failed at `audio/client.c:9`
(`ZX_TABLE` undeclared); the compiler and seven source paths also changed during
the run. Both ordinary/temporary runner hashes stayed stable and cleanup passed.
The exact-document guard has offline/syntax checks but no runtime pass.
No phone or native runtime pass is claimed.
