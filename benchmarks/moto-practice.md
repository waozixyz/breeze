# Moto PiP lag / End verification

## Current evidence — 2026-12-21

Moto e6 play, registry-resolved USB connection on desktop. Existing
`xyz.waozi.inbe.debug` code207 / 2.2.0, armeabi-v7a. Installed APK SHA-256:
`d1658ed66cdf4e7f432aca673b5ea958f1dfea64f38d29a30593149b4e44e645`.
This collection did not change the package. No Pixel access, install, launch, input, force-stop,
data reset, seeding, profile isolation, counter reset or screen capture occurred.

### Frame timing

`moto-practice-baseline.json` contains two passive summaries, 10.488 seconds apart.
Both report the same three cumulative View frames: three janky, p50 89 ms,
p95 250 ms. **These are old cumulative counters, not workload measurements.**
No new View samples appeared in this interval. Native SurfaceView presentation
is not established by these counters. No FPS, input latency, PiP overhead or
before/after improvement can be inferred.

### Lifecycle

Existing debug activity was foreground RESUMED, not system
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

The original attempt preserved compact deterministic hashes of its
workload source subset and compiler identity. Compiler stayed stable. The
original broad capture reported unrelated test drift (sources_stable=false);
the retained workload subset did not drift. The historical capture omitted
linked submodule bodies, which cannot be reconstructed retrospectively.
It remains incomplete; the current JSON has been replaced by the latest
attempt below. No valid runtime timings or content-preservation passes were
obtained. No upstream/app sources were edited here.
The End worker's concurrent preflight failed before its wrapper build; it
confirmed no shared runner mutation. Shared build/heavy slot was handed back.

### Current-tree retries

The coordinator released the Linux heavy slot and the End-test runner before
these attempts. `app.tsx` type/supported-construct checks passed before both.

- 13:12:46–13:15:11 UTC: ordinary and temporary native runners built. Runtime
  aborted before measurement at the initial `count > 1` Diary-field guard.
  The actual count was not logged. Three Entity manifests changed during
  the attempt; the compiler and runner binaries stayed stable. Zero rows.
- 13:19:11–13:21:29 UTC: ordinary and temporary runners built, but fixture
  provider compilation failed at `modules/audio/client.c:9` because `ZX_TABLE`
  was undeclared. Exit1, zero rows, incomplete. The JSON records this attempt.
  Compiler SHA changed from `3376aa89…` to `56965685…` during the run; these
  seven source paths also changed:
  `module/waozi/diary/tools/check-local-startup.py`,
  `module/waozi/entity/profile/display.tsx`,
  `sdk/src/compiler/codegen/native/llvm.c`,
  `sdk/src/compiler/frontends/c99/include/ziran_value.h`,
  `sdk/src/compiler/frontends/c99/lower.c`, `sdk/src/zx/builtin_ids.h`,
  and `sdk/src/zx/value.c`. Full before/after hashes are in the JSON. The three
  previously changing Entity manifests stayed stable.

Both retries verified an ordinary unwrapped `build/ziran-ui` before and after
the run, with matching hashes. Only a managed TMPDIR runner carried benchmark
wrappers; its pre/post hashes also matched. That runner and its isolated profile
were removed, and the heavy slot was released to the coordinator. No benchmark
worker remains running.

The harness now requires exact reconstruction of the initial 2,544-character
document, including blank lines, without assuming multiple native fields.
It compares every field ID and complete text byte-for-byte during input,
restoration and session close, and requires 48 paragraphs and 15 preserved
mode trials. Completion additionally requires all 45 unique sample groups,
stable source/compiler/runner hashes and a final preservation receipt.
Offline evidence tests, shell syntax and native C syntax checks pass; the
corrected document guard has not reached runtime because of the provider
failure. A coherent compiler/provider snapshot and a coordinated heavy slot
are required before another attempt. There are no current valid timings.

At 14:56:30–14:59:16 UTC, the newly released compiler window allowed app checking,
both host builds and native provider compilation to pass. The runtime logged
`Diary native fields captured: 0` and rejected the initial content guard before
timing (exit134, zero rows). Compiler/C-compiler and both runner hashes stayed
stable; the ordinary runner remained unwrapped and managed scratch was removed.
Only SDK `src/platform/android/{gpu.c,gpu.h,input_timing.h,zx_host.c}` drifted;
the failed result in commit `54a3291ad` retains those four before/after hashes. The heavy slot
and source freeze were released immediately after this attempt.

Source inspection found the harness error: `FieldState` stores uncontrolled
fields only; RichEditor supplies controlled textarea values. The guard now
reads the actual textarea node IDs and complete values, including pending
active-native text, and repeats the comparison after forced scene updates.
An offline native regression using the actual guard passes with controlled
nodes and an empty field cache, and rejects inactive-text corruption, a missing
field and a changed ID. The full 45-row workload remains unverified. Future
Linux snapshots exclude SDK `src/platform/android/`, which the Linux host does
not compile, while retaining shared platform and compiler target code. The
failed result is unchanged by this prospective correction.

At 15:35:22–15:35:24 UTC, the post-JSON exclusive window used SDK
`41fe4d9f60a683f05d8d18d6695e4ec6e1658672`, compiler source
`2fd5ceb366921b001a82932a851cf446e87ca195` and compiler binary SHA-256
`181c1baa7881680f300b927deb8f00f5432c72726c4da324bdff6c3450151b66`.
`app.tsx` preflight failed (exit1) before either host build; zero rows, no runtime
content/image/library receipt. Sources, compiler and C compiler stayed stable,
with no drift. The ordinary runner was untouched, managed scratch was removed,
and the timing slot was immediately released to both coordinators.

The first diagnostics were TS2571 at `entity/profile/local-style.ts:29:27`
on `parseJson(saved).value`, and TS18046 at line63:31 on assigning
`current.value`. Numerous TS2571/TS18046 unknown-type diagnostics followed in
Entity, Breeze, Lumi and Audio. The saved desktop receipt is
`dca89fc04edd32164701f2f252a1b0ccfe63`; its output was sampled rather than
rerunning the failed command. Commit `1f34b6e30` preserves this rejected attempt's
full pre/post source-scope and compiler hashes plus the final diagnostic tail.
No app or SDK source was edited here. Compiler/provider linkage, corrected
runtime preservation and all 45 timing rows still need verification after the
owning lane restores app preflight and the coordinator releases another slot.

At 15:53:50–15:56:05 UTC, one post-fix attempt used SDK
`fb9fb5c6db4a9e9aa02d8fda5b18ef3547afe882`, compiler source
`6f58cd1e02154c50207ab01ac159e89d359d3377`, and compiler binary SHA-256
`90485fe65882c6f9f93940dfa825f1d60ad022237455f2a932ce6869a5e60316`.
`app.tsx` preflight and both O2 host builds passed. Native fixture provider
compilation then failed (exit1) on undeclared `zx_json_parse` and
`zx_json_stringify`; the resulting implicit `int` return caused incompatible
`ZxValue` arguments, assignments and initializers. The earliest sampled error
was `grants/grants.c:279:20`. Entity diagnostics included
`account/encrypted/backup_wire.c:51:36` and `57:10`,
`profile/inbe_sync.c:420:31`, `profile/inbe.c:57:10`, `399:18` and `434:14`,
`account/encrypted/record.c:245:17`, and `account/encrypted/entity.c:186:51`.

The saved desktop command receipt is `3ee77da8f0a49db847fd9baa0b30cce67bd2`.
The current JSON contains this attempt's full pre/post scope digests and
compiler hashes. Sources, compiler and C compiler stayed stable with no drift.
Both runner hashes matched before/after: ordinary unwrapped
`2ca7054f859dd3571c73361f354cd0aed4ec67baa0b62fb9a0955ca0b93272ed`,
temporary benchmark `536497eb20ff3ceefd085335413913a9141624265e30ff20c8a3c9796bc02619`.
The ordinary runner was verified restored, managed scratch was removed, and
the build/source freeze was explicitly released to both coordinators.

This attempt produced zero of 45 rows and no runtime image/library or content
preservation receipt. Median/p95 and full-content preservation are unverified;
no performance or lifecycle conclusion follows. Offline evidence checks and
saved-result assertions passed (`bddf38c779b4d951ea024a4e9015526e37a8`).
No harness, app or SDK code was changed for this attempt, and no phone action,
installation or release was performed. The next actionable failure is the
native JSON provider API mismatch, assigned back to the owning lane; another
benchmark requires its fix and a fresh coordinated stable timing window.

## Incoming current build exercise

Installation stays with the coordinator. Do not change or add packages here.
After the coordinator supplies installation evidence, rediscover Moto and
verify physical serial, package, actual version and APK hash. Repeat passive
collection after setting `ANDROID_SERIAL` to the fresh registry-resolved
endpoint, using `python3 benchmarks/moto-practice.py --phase current
--expect-code CODE --physical-serial REGISTRY_PHYSICAL_SERIAL`. The collector
checks physical identity and Moto e6 play model at runtime before collection;
it never stores the endpoint, physical serial or APK installation path.
Compare elapsed interval and *new* samples separately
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

## Evidence provenance

Future native runs hash app sources/configuration, the fixture and harness,
SDK compiler/runtime/UI sources and native build inputs, and source modules
resolved recursively from app/module locks and live local-link overrides,
plus SDK Makefile support modules. Filesystem
traversal includes linked and nested submodule bodies; it omits unrelated
tests, documentation and generated/build directories. Source hashes stay in
memory; JSON keeps deterministic per-scope digests/counts and any changed,
added or deleted workload paths with before/after hashes. Compiler binary
identity is recorded independently. The scope digests are conservative source
coverage, not a claim that every hashed function executed.

`python3 -B benchmarks/check-evidence.py` checks identity/model guards and
parsers offline, preserved archived counters, submodule body/add/delete
detection, deterministic hashing and strict 45-row/preservation gates.
It performs no device action, native compilation or timing workload.
