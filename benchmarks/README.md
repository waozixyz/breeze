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
native attempts, current provider/compiler blocker and incoming-build exercise.
The current results JSON is a failed attempt with zero measurements. The latest
run (15:35:22–15:35:24 UTC) failed `app.tsx` preflight with TS2571/TS18046
unknown-type errors across Breeze and linked modules. SDK `41fe4d9f6`, compiler
source `2fd5ceb`, and compiler binary `181c1baa…` were used; source, compiler
and C-compiler fingerprints stayed stable with no drift. No host build, runtime
guard or timing was reached; the ordinary runner was untouched and scratch
cleanup passed. The earlier uncontrolled-field cache bug is fixed and has an
offline native regression pass, but the full 45-row workload remains unverified.
No phone or native runtime pass is claimed.
