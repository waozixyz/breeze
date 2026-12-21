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
Commit `53505e141` contains this attempt's full pre/post scope digests and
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

### Complete workload with concurrent compilation

The single post-provider attempt ran at 16:16:52.060–16:20:36.416 UTC using
Breeze `53505e141`, SDK `fb9fb5c6db4a9e9aa02d8fda5b18ef3547afe882`, compiler
source `6f58cd1`, compiler binary SHA-256
`90485fe65882c6f9f93940dfa825f1d60ad022237455f2a932ce6869a5e60316`, live
Entity `46b2165ffb2f954f0829bd4dee81e007342767ce` and Grants
`2ee2dfbe8130febd29bfd8f22b17dcd4b92dd48e`. Both providers resolved directly
from Breeze's relative local links, not a cached older package. SDK/compiler
working changes from other lanes were preserved and covered by pre/post source
hashes; the commit IDs alone do not identify those bodies.

Desktop receipt `5cdc7e549e0070b47e093732d52c9ad43775` exited0 and produced all
45 unique rows. Full content passed across 15 mode trials: 97 native fields,
2,448 field-text bytes, all 2,544 document bytes after reconstructing field
separators, and 48 paragraphs. Source, compiler, C-compiler and runner checks
passed with zero drift. Resident image SHA-256
`7add19bb3bd5ec628507d7f3c8c609674ca09c3ad3f83efcdb560f982eb3eeab`
matched before/after (19,526,608 bytes). All 213 initially loaded libraries
retained their hashes; three additional libraries appeared in the final receipt.
The ordinary runner was verified unwrapped and restored with unchanged hash;
managed scratch was removed. Saved-result assertions passed in receipt
`6b9670c2782878b786d77f02d0bf8308d08d`.

**Timing isolation failed.** The initial `/proc/PID/exe` process scan silently
skipped inaccessible entries; its empty output was not proof that no build was
active. Saved `ps` observations found Grants compilation during host building
(16:18:12), another provider build near sampling start (16:19:20), and an active
Grants `island_unlock_test` native compile alongside the running fixture at
16:20:09. Exact receipts and observation times are appended under the JSON's
`timing_isolation` field. The original collector's `complete:true` means its
workload, preservation and provenance gates passed. It does not override this
overlap finding. No samples were corrected, subtracted, discarded or invented.

The following are observed milliseconds, qualified by that overlap. Each entry
is the median of five trials' p50/p95, not a percentile pooled across trials.

| Mode | Work | Median trial p50 | Median trial p95 |
| --- | --- | ---: | ---: |
| Diary | Frame | 0.00366 | 4.12314 |
| Ticking | Frame | 0.05617 | 4.52265 |
| Paused | Frame | 0.04055 | 3.87652 |
| Diary | Input + frame | 0.04199 | 8.08847 |
| Ticking | Input + frame | 0.10010 | 65.29377 |
| Paused | Input + frame | 0.08315 | 14.01095 |
| Diary | Forced scene update | 96.61214 | 101.16282 |
| Ticking | Forced scene update | 105.12596 | 108.17073 |
| Paused | Forced scene update | 107.47072 | 115.95731 |

Forced scene updates are expensive in every mode, and ticking has the largest
observed input tail. The current aggregate update counts do not identify which
slow input frames performed a full update or retained activity; a precise
correlation trace is needed before assigning the spike to an app action.
This logical-clock scene/input workload is separate from End lifecycle and
latency, GPU presentation and Android/Moto behavior. No before/after improvement
or uncontended baseline is established.

After releasing the slot, a prospective benchmark-only fix replaced the broken
permission-dependent process scan with a `ps` preflight. It rejects a visible
compiler/build process or an unreadable table without stopping other workers,
and records the observation before app checking. Offline regressions cover live,
stopped and zombie processes, invalid metadata and lookup failures. This guard
was not part of the measured source snapshot and does not continuously monitor
the machine. No second timing attempt was started. The coordinator now owns
the build slot; instrumented verification needs a fresh release.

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
## Instrumented Linux verification — 16:38–16:42 UTC

One `input-trace-v1` collection completed at
2026-12-21T16:38:49.246902Z–16:42:08.957604Z. All 45 aggregate rows and all
1,200 input rows passed. The native wrapper unit test, instrumented C syntax,
offline evidence checks, live forced-refresh calibration and content guards
passed. The original ordinary evidence remains byte-for-byte unchanged at
SHA-256 `ebae9d2f37aa44a22a09d6f7c1531c25e9e9220d333fd60d4a494c923fcb6a61`.
Full rows, pre/post hashes and annotations are in
[`diary-practice-instrumented-results.json`](diary-practice-instrumented-results.json).

### Exact checkpoint and preservation

| Input | Captured value |
| --- | --- |
| Breeze base, with owned benchmark changes | `9644317702d166a14e0b137490542cc4bab915a5` |
| Practice | `14159592a6299e491fe7ed34d7e82ba20c78625f` |
| SDK base, with captured working sources | `a89febfc6371678d4ad29be86f95d839d0841fc5` |
| Entity | `46b2165ffb2f954f0829bd4dee81e007342767ce` |
| Grants | `d36b81d55fcdd7e96f7588a530413fb6b84fb543` |
| Compiler source | `6f58cd1e02154c50207ab01ac159e89d359d3377` |
| Compiler binary, 6,284,032 bytes | `90485fe65882c6f9f93940dfa825f1d60ad022237455f2a932ce6869a5e60316` |
| Combined workload source digest, before and after | `5e92dbfbdac1565e0d6abd55736d00d89b52401ef5a690fb7792d81294ba3d8d` |
| Runtime image, 19,526,612 bytes | `3d2f0d7c4499c7c044827ce14708c3f2609d3b0724fb9a732a636457b93c8798` |
| Instrumented runner, 3,366,184 bytes | `217c0161bb3b7463544cb5a42902c83118c2c648f4c54f85156ddf35c3352a30` |
| Ordinary runner before/restored, 3,337,480 bytes | `2ca7054f859dd3571c73361f354cd0aed4ec67baa0b62fb9a0955ca0b93272ed` |

Git IDs alone do not describe a clean checkout. Captured source digests cover
the actual linked working bodies; pre/post source drift is empty. Compiler,
C compiler, resident image, initially loaded libraries and both runner hashes
are stable. There were 213 initial libraries and 216 final libraries, including
three lazy additions. The ordinary runner remains unwrapped. Calibration
intercepted one forced tree refresh. Managed benchmark/test temporaries were
removed. All 97 native Diary fields, 2,448 field-text bytes and the complete
2,544-byte reconstructed document, including separators and 48 paragraphs,
were preserved across all 15 mode trials.

### Frame and input timing

Values below are milliseconds. p50/p95 are medians of five trial percentiles,
not pooled percentiles. Instrumentation adds counter/clock overhead and one
pre-trial calibration, so these are a distinct verification, not a measured
before/after improvement over the earlier ordinary collection.

| Mode | Work | p50 | p95 | Worst trial p95 | Median trial CPU mean |
| --- | --- | ---: | ---: | ---: | ---: |
| Diary | Frame | 0.003710 | 4.181925 | 4.202484 | 0.359619 |
| Ticking | Frame | 0.054730 | 4.282015 | 4.490185 | 2.027895 |
| Paused | Frame | 0.038800 | 3.849924 | 4.187084 | 0.434832 |
| Diary | Input + frame | 0.039860 | 12.388304 | 28.419539 | 6.203550 |
| Ticking | Input + frame | 0.098721 | 67.311544 | 71.864580 | 9.194926 |
| Paused | Input + frame | 0.085000 | 13.094545 | 13.512267 | 7.991005 |
| Diary | Forced scene | 99.466226 | 102.031573 | 106.145200 | 104.237456 |
| Ticking | Forced scene | 107.608423 | 111.965600 | 114.074555 | 111.856847 |
| Paused | Forced scene | 107.487633 | 113.821436 | 126.928133 | 114.522813 |

The largest observed input spikes occur inside native text replacement,
before the following frame. Zero-based samples 0, 33 and 67 trigger full tree
refreshes in every mode/trial. Diary and ticking each count 20 actual input-stage
tree refreshes over 400 inputs; paused counts 25. Sample 67 performs two trees:
ticking input takes 200.780197–213.967562 ms, then adds a 66.851984–67.979167 ms
frame stage. These are retained raw samples, not hidden by the percentile table.
The RichEditor source deliberately stops deferring native layout on its first
edit/history change and estimated wrap boundaries. That is consistent with the
sample pattern; the trace does not separately profile parsing, layout, rendering
or explain each extra tree pass.

| Worst observed combined sample | Trial / sample (zero-based) | Input ms | Frame ms | Combined ms |
| --- | --- | ---: | ---: | ---: |
| Diary | 2 / 67 | 200.455197 | 0.043940 | 200.499137 |
| Ticking | 2 / 67 | 213.730303 | 67.979167 | 281.709470 |
| Paused | 3 / 0 | 214.376595 | 11.312489 | 225.689084 |

The additional ticking cost is a successful retained binding path. Its ten
binding attempts (samples 7 and 67 in each of five trials) all return layout mode
3, with zero binding failures. Their complete frame stages take
64.807445–71.821180 ms, median 67.572394 ms. The requesting callback is the mounted
`main.practice.practice-in-picture`. There are zero ordinary frame rebuild
requests and zero frame-stage full tree refreshes across all 1,200 inputs.
Thus the earlier hypothesis of failed retention causing a full frame rebuild
is not supported by this run. SDK source shows successful binding refresh still
walks global sibling/style state and the host subsequently runs global layout.
The trace times this complete path; it does not assign the entire cost to one
of those internal functions.

Source handoff: `ziran/modules/ui/rich-editor.c` RE_INPUT native-layout hint
eligibility, `ziran/src/zx/ui/input.c` `zx_ui_text_selection`,
`ziran/src/zx/ui/tree.c` `zx_ui_bindings_frame`, and
`ziran/src/zx/ui/view.c` `update_frame`. Application requests originate in
Practice `view.tsx`'s compact-runner frame handler. These point to implementation
work; they do not substitute for an internal timing profile.

| Mode, 400 inputs each | Samples over 16.667 ms | With input tree refresh | With retained binding | Without any tree |
| --- | ---: | ---: | ---: | ---: |
| Diary | 16 | 15 | 0 | 1 |
| Ticking | 20 | 15 | 10 | 5 |
| Paused | 15 | 15 | 0 | 0 |

Categories overlap: five ticking samples contain both input trees and a
retained binding frame. Diary trial 1/sample 71 has a 28.381239 ms frame with
no tree, binding or ordinary request; its cause remains unmeasured. No GC,
scheduler or I/O cause is invented for it. Idle-frame p95 also conceals these
rare larger input costs. The observed slow paths remain unresolved; this
verification makes no claim that lag has been removed.

### Lifecycle, interference and handoff

The existing fixture completed ten production End-confirm sequences, asserting
that Practice running/mini indicators disappear and Diary content survives.
This is a native fixture lifecycle check, separate from the frame timings.
It measures no End latency and establishes no Android service, audio-resource,
process or system PiP lifecycle result. The safe Moto observations above remain
the only device evidence from this task; no new phone operation occurred.

The parent explicitly opened this window. Both preflights found no competing
compiler. Saved `ps` observations at 16:39:34.823926 UTC (host build) and
16:41:01.633976 UTC (workload) found no external build; the latter found no
compiler at all. These are sampled observations, not continuous isolation proof.
Host load averages were 26.58/25.78/25.41 before and 25.54/25.74/25.47 after
on 32 logical CPUs. Unsampled or non-compiler host work cannot be ruled out.
Timings are neither corrected nor subtracted for interference.

Collection: `desktop_run dd46c3a5129b7bfe15e012d5edebc1903441`, exit 0.
Verification: `63a5bac548c1aa26b7163d728e9331de2265` and
`303f9d2c6f63fb6558f6f8b4395b51b7784b`. The build slot was returned directly
to the parent immediately after completion via `breeze-instrumented-slot-return-1642`,
and to delivery via `breeze-instrumented-slot-return-delivery-1642`.
No further build or matrix was started. This task made no app/SDK source,
device package, owner data or release change. The confirmed input-refresh and
retained-binding/layout slow paths were reported to the coordinator for the
next implementation lane.
