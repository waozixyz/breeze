# Moto PiP lag / End verification

## Current evidence — 2026-12-21

Moto e6 play, physical serial `ZE2223BQZT`, USB on desktop. Existing
`xyz.waozi.inbe.debug` code207 / 2.2.0, armeabi-v7a. Installed APK SHA-256:
`d1658ed66cdf4e7f432aca673b5ea958f1dfea64f38d29a30593149b4e44e645`.
Package remains unchanged. No Pixel access, install, launch, input, force-stop,
data reset, seeding, profile isolation, counter reset or screen capture occurred.

### Frame timing

`moto-practice-baseline.json` contains two passive dumps, 10.488 seconds apart.
Both report the same three cumulative View frames: three janky, p50 89 ms,
p95 250 ms. **These are old cumulative counters, not workload measurements.**
No new View samples appeared in this interval. Native SurfaceView presentation
is not established by these counters. No FPS, input latency, PiP overhead or
before/after improvement can be inferred.

### Lifecycle

Existing debug activity was foreground RESUMED, PID21741, task4615, not system
PiP. Package services dumps were empty in both samples. Neither observation
proves Practice runner shutdown, audio release, callback cancellation or End
delivery. End/Cancel were not exercised. Existing content and session were
left untouched. `run-as` rejected the package as not debuggable; storage and
unsaved-draft preservation cannot be independently established. A matched
interactive baseline is unavailable under the no-persistent-change constraint.

## Native workload attempt

After `codex-practice-practice-end-confirm` explicitly released the shared
runner, `python3 benchmarks/diary-practice.py` ran at 11:30:58–11:32:13 UTC.
Exit1, zero measurements, incomplete. Actual fixture/provider compilation:

- `modules/embedded-app/embedded.c:12`: missing `zx/lua_ops.h`.
- `modules/three/model.c:124,130`: undeclared `zx_table_get` / `zx_table_set`.
- `modules/three/native.c:8`: undeclared `zx_table`, invalid initializer.

The result JSON preserves 9,139 pre/post source hashes and compiler identity.
Compiler stayed stable. `ziran/tests/runtime-neutral/lua_removal.py` changed
during the attempt; sources_stable=false. There are no valid runtime timings
or content-preservation passes. No upstream/app sources were edited here.
The End worker's concurrent preflight failed before its wrapper build; it
confirmed no shared runner mutation. Shared build/heavy slot was handed back.

Harness changes now compare every Diary field ID and full text byte-for-byte,
including inactive paragraphs during input, restoration and session close.
Completion requires the exact 45 unique mode/work/trial/sample combinations,
stable pre/post sources/compiler and a final preservation receipt. These new
runtime assertions remain unverified because provider compilation failed.
Managed TMPDIR is mandatory, temporary profiles are removed by trap, and the
wrapper build uses one job. No benchmark worker remains running.

## Incoming current build exercise

Installation stays with the coordinator. Do not change or add packages here.
After the coordinator supplies installation evidence, rediscover Moto and
verify physical serial, package, actual version and APK hash. Repeat passive
collection with `python3 benchmarks/moto-practice.py --phase current
--expect-code CODE`. Compare elapsed interval and *new* samples separately
from cumulative startup counters. This collector does not exercise controls.

Interactive timing/lifecycle remains gated on a demonstrably safe existing
state and a means to preserve complete persistent content without restoring
over live drafts or sessions. Do not create test Diary entries or start/End
a session merely to obtain numbers. No authorized isolated Android workload
exists in code207, so do not substitute another package or seed owner data.

When the safe condition can be met, use the same viewport, paragraph content,
warmup, trials and order for Diary / ticking floating / paused floating.
Measure input/frame presentation independently from lifecycle. Lifecycle
checks cover running and paused ×/Cancel/×/End, immediate player unmount,
newest Diary text, no second termination, stale touches, drag and resize,
background/PiP/audio/provider cleanup. Verify complete pre/post content;
a changed byte or unverifiable resource boundary is a failure or explicit gap.
Do not combine Linux scene CPU work with Android presentation statistics.

Retry the native workload only after provider fixes and a fresh exclusive
`build/ziran-ui` release. Keep its logical-clock frame/input/scene metrics
separate from End regression results. No release, CI or installation pass
is claimed by this report.
