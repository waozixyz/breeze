# Retained CSS candidate: private Linux comparison

SDK `82006c946` does not demonstrate a Breeze lag improvement in this matched
workload. All 45 measurement groups and 1,200 input samples passed, with complete
document preservation and no source/compiler/runtime drift. The ten retained
binding frames still cost roughly 63–71 ms. Input-triggered full trees at samples
0, 33 and 67 remain unchanged. This is one sequential comparison under shared
machine load, not a statistically established regression or phone latency result.

## Evidence and controls

- Baseline: [instrumented results](diary-practice-instrumented-results.json),
  preserved from Breeze commit `982fe2e4e8afb4b6e44711cd0700a64ba727be8f`.
- Candidate: [retained CSS results](diary-practice-retained-css-results.json).
- Same `input-trace-v1`, 390×780 private Xvfb, network namespace, fresh empty
  profile, ordinary interpreter/backend, O2 host, one build job, logical 60 Hz
  clock, 60-frame warmup, five trials with reversed mode order, 48 two-newline
  paragraphs and 80 native replacements per mode/trial. No source edits occurred
  during the run.
- One candidate run only. Command `2a4fce694c39cb6da199db8447f4c09eef39` first
  rejected another visible compiler at 17:10:42.990045 UTC before any build or
  measurement. The coordinator confirmed those Island checks finished and
  issued a fresh start.
- Candidate command `c2c476e5e92aa37ea6f5ad3b8c276ee3a9ba` exited 0. The build slot
  was returned immediately after completion. No rerun, installation, release or
  publication was performed during the measurement.

| Checkpoint | Baseline | Candidate |
| --- | --- | --- |
| UTC start | 2026-12-21 16:38:49.246902 | 2026-12-21 17:12:09.082198 |
| UTC finish | 2026-12-21 16:42:08.957604 | 2026-12-21 17:15:24.486395 |
| Breeze HEAD | `9644317702d166a14e0b137490542cc4bab915a5` | `982fe2e4e8afb4b6e44711cd0700a64ba727be8f` |
| SDK HEAD | `a89febfc6371678d4ad29be86f95d839d0841fc5` | `82006c9466dee961b1beb75c96c0ae6b81bf82d8` |
| Practice HEAD | `14159592a6299e491fe7ed34d7e82ba20c78625f` | Same |
| Entity HEAD | `46b2165ffb2f954f0829bd4dee81e007342767ce` | Same |
| Grants HEAD | `d36b81d55fcdd7e96f7588a530413fb6b84fb543` | Same |

The compiler binary was identical across runs and stable pre/post:

- SHA-256 `90485fe65882c6f9f93940dfa825f1d60ad022237455f2a932ce6869a5e60316`.
- 6,284,032 bytes; mtime_ns `1797867951604963642`.
- C compiler: GCC 14.2.0, Debian 14.2.0-19; SHA-256
  `a23ecab8ff08f09ad8c80602c2c5df7f49e09c25905cb8975902e101bf72635f`.

Only the SDK and harness source scopes differ between runs. All production app,
app-configuration and resolved module scope digests are identical, including
RichEditor. The harness change adds the Python output filename option; the native
workload and wrapper settings are unchanged. SDK `82006c946` commits the retained
CSS change and focused host test harness. The original capture included working
SDK bodies and archives only scope digests, so commit IDs alone cannot provide
an exact file-level baseline delta.

| Source scope | Baseline SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| Harness | `4dd8652cd5349ae1f108a370ec5c145e3f5df0bf2d5a08b300c5eaffaf935e53` | `5cc5cc7c2f61d62a5f7678e21b4e1a6bbac57b8a91be2565ac804b95dab27715` |
| SDK | `3901efd0aa7b084fea8d8971e546d2220f5967975600c0a6fbf5dc78072cfe36` | `d034cb8048b5ee56eb96944d718816a1d44b89c13c5b77262b1302c65b87c025` |
| Combined | `5e92dbfbdac1565e0d6abd55736d00d89b52401ef5a690fb7792d81294ba3d8d` | `a0cbda2046dbeffbab0298bae9416cdf7fe195535b12b3578345e87bc37d14ed` |

Each run has exactly equal pre/post combined and per-scope digests; both drift
lists are empty. Compiler, C compiler, runners, resident image and initial
libraries passed their stability checks. The resident image is identical across
runs: SHA-256 `3d2f0d7c4499c7c044827ce14708c3f2609d3b0724fb9a732a636457b93c8798`,
19,526,612 bytes. All 213 initial and 216 final named library file receipts are
identical between runs; the three late-loaded libraries remain in final receipts.

| Host runner | Baseline SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| Ordinary, restored unchanged | `2ca7054f859dd3571c73361f354cd0aed4ec67baa0b62fb9a0955ca0b93272ed` | `4cc29229027d5fa9a77b7edbdff8bc4ba52fa74730beeae65122f858abc8fc4f` |
| Instrumented, unchanged during run | `217c0161bb3b7463544cb5a42902c83118c2c648f4c54f85156ddf35c3352a30` | `1fcab22d5f1d5bcba87c6082134b3f70830624bb3ad39b897718f6f147bf84f5` |

## All three modes

Values are baseline → candidate in milliseconds. P50/p95 and CPU columns are
the median of the five trial statistics; worst p95 is the largest trial p95.
These percentiles do not replace the individual tail observations below.

### Idle scene frames

| Mode | Median p50 | Median p95 | Worst p95 | Median CPU mean |
| --- | ---: | ---: | ---: | ---: |
| Diary | 0.003710 → 0.003710 | 4.181925 → 3.995473 | 4.202484 → 4.269134 | 0.359619 → 0.393326 |
| Ticking | 0.054730 → 0.053391 | 4.282015 → 4.311904 | 4.490185 → 4.380765 | 2.027895 → 1.974616 |
| Paused | 0.038800 → 0.039570 | 3.849924 → 4.028923 | 4.187084 → 4.198974 | 0.434832 → 0.460530 |

### Native input plus subsequent frame

| Mode | Median p50 | Median p95 | Worst p95 | Median CPU mean |
| --- | ---: | ---: | ---: | ---: |
| Diary | 0.039860 → 0.038700 | 12.388304 → 10.278444 | 28.419539 → 14.720998 | 6.203550 → 6.062378 |
| Ticking | 0.098721 → 0.096671 | 67.311544 → 68.930055 | 71.864580 → 70.930722 | 9.194926 → 9.232142 |
| Paused | 0.085000 → 0.081420 | 13.094545 → 13.415824 | 13.512267 → 23.620128 | 7.991005 → 8.297676 |

### Forced full scene update

| Mode | Median p50 | Median p95 | Worst p95 | Median CPU mean |
| --- | ---: | ---: | ---: | ---: |
| Diary | 99.466226 → 97.871151 | 102.031573 → 104.097171 | 106.145200 → 105.484213 | 104.237456 → 104.786784 |
| Ticking | 107.608423 → 106.362539 | 111.965600 → 113.730862 | 114.074555 → 114.680114 | 111.856847 → 113.329129 |
| Paused | 107.487633 → 109.357186 | 113.821436 → 113.770820 | 126.928133 → 115.859858 | 114.522813 → 115.665608 |

Ticking input-plus-frame median-trial p95 changes by +2.40%; retained binding-frame
median changes by +1.91%. These observations show the candidate has not removed
the measured lag. Shared-load variation prevents treating these small aggregate
changes as an established regression.

## All ten retained binding events

Every event remains a successful retained binding with layout result 3, at the
same trial/sample and node 313: `main`, empty ID, classes
`mui mui-light mui-platform-gtk practice practice-in-picture`. There are zero
binding rebuild results, ordinary callback rebuild requests or frame-stage full
tree calls. Frame timing includes callbacks, bindings, style/layout and
presentation work; it does not separately time the binding function.

| Trial | Sample | Baseline input ms | Candidate input ms | Baseline frame ms | Candidate frame ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 7 | 0.028580 | 0.029580 | 65.661989 | 69.707208 |
| 0 | 67 | 208.645478 | 218.877475 | 66.851984 | 68.974225 |
| 1 | 7 | 0.034710 | 0.036300 | 67.276834 | 68.893755 |
| 1 | 67 | 213.116423 | 210.390198 | 67.662016 | 68.832725 |
| 2 | 7 | 0.043400 | 0.033090 | 71.821180 | 70.897632 |
| 2 | 67 | 213.730303 | 218.070312 | 67.979167 | 70.245740 |
| 3 | 7 | 0.034430 | 0.033100 | 64.807445 | 66.525197 |
| 3 | 67 | 200.780197 | 208.450621 | 67.553064 | 67.116630 |
| 4 | 7 | 0.036640 | 0.034230 | 68.590397 | 64.973942 |
| 4 | 67 | 213.967562 | 202.626614 | 67.591724 | 63.274427 |

Frame min / median / max: 64.807445 / 67.572394 / 71.821180 →
63.274427 / 68.863240 / 70.897632 ms.

## Input trees and tail samples

Full-tree event identities and counts match exactly. Every mode/trial still
triggers native-input full trees at samples 0, 33 and 67. Diary and ticking
perform 1, 1 and 2 trees at those samples; paused performs 2, 1 and 2. This is
20 / 20 / 25 input-stage tree calls across 400 inputs per mode. None of the
1,200 subsequent frame stages performs a full tree.

| Mode | Samples >16.667 ms, baseline → candidate | Worst combined ms, baseline → candidate | Candidate worst location | Candidate input + frame ms |
| --- | ---: | ---: | --- | --- |
| Diary | 16 → 15 | 200.499137 → 198.707829 | Trial 0, sample 67 | 198.646369 + 0.061460 |
| Ticking | 20 → 21 | 281.709470 → 288.316052 | Trial 2, sample 67 | 218.070312 + 70.245740 |
| Paused | 15 → 16 | 225.689084 → 220.299181 | Trial 3, sample 67 | 209.517517 + 10.781664 |

All 15 tree-bearing input samples per mode exceed the threshold in both runs.
All ten ticking binding events exceed it; five overlap an input-tree sample.
The candidate also has two unexplained slow frame samples with no counted tree,
binding or ordinary request: paused trial 1/sample 73 (23.585028 ms frame), and
ticking trial 4/sample 42 (23.805166 ms frame). The baseline has one such Diary
sample (trial 1/sample 71, 28.381239 ms frame). No scheduler, GC, I/O or other
cause is inferred for these uncounted intervals.

## Isolation, content and lifecycle

- Candidate preflights at 17:12:07.873729 and 17:12:09.165806 UTC found no competing
  compiler. Receipt `b4428f3ea3b4ff7df1b922c9f00f166ecc64` at 17:12:43.240043 UTC
  found only this run's make/cc/cc1 descendants. Receipt
  `efe1313a10613e3dc71fb7f19cc89ca9d04a` at 17:14:20.688327 UTC found no compiler
  jobs. This is coordinated, sampled isolation evidence, not continuous monitoring.
- The host has 32 logical CPUs. Load averages baseline before/after:
  26.5806/25.7769/25.4131 → 25.5449/25.7354/25.4707; candidate:
  24.8940/23.4175/23.6143 → 23.7666/23.4927/23.6030. Noncompiler work and short
  unsampled overlaps remain possible. No timing correction is applied.
- Both runs preserved all 97 native fields: 2,448 field text bytes reconstruct
  all 2,544 document bytes, including every empty line, and 48 paragraphs over
  all 15 mode trials. Calibration intercepted one forced tree in each run.
- Ten production-fixture End confirmation sequences completed their state/content
  assertions. End interaction latency was not measured. This does not verify
  Android services, audio/process lifecycle or system PiP behavior. No Moto or
  Pixel action occurred.
- The ordinary unwrapped runner was restored. Successful shell cleanup removed
  the private profile and temporary runner. No detached worker was created.

## Output safety and file preservation

The new `--output NAME.json` accepts a simple JSON basename under `benchmarks`.
Explicit existing paths, including dangling symlinks, fail before builds.
Final writes use exclusive creation, preserving a file that appears after
preflight. Offline regression checks cover invalid paths, existing evidence,
late collisions and dangling symlinks. The existing provenance/content checks,
shell syntax and Python AST checks passed in command
`81af311dc13d0d5eb94845ac76b3c74da578`. A follow-up after measurement preserves
the documented default command: an occupied default receives the first unused
numbered filename, printed as `BREEZE_OUTPUT`. That follow-up changes the current
harness source digest from the archived measured digest; it does not alter this
candidate JSON or any native workload/trace setting. Candidate validation and
all 36 aggregate value pairs and 40 binding timing values were checked against
this report in command `d959204bef54db682173594e122b488cd150`.

| File | SHA-256 |
| --- | --- |
| `diary-practice-results.json` | `ebae9d2f37aa44a22a09d6f7c1531c25e9e9220d333fd60d4a494c923fcb6a61` |
| `diary-practice-instrumented-results.json` | `9f7054feab0158e718ca4943730f450717aeba14fa9cace280b0f2c365f7c0d7` |
| `diary-practice-retained-css-results.json` | `96156dab3da6417722030a19b79ce3ee32ddc4008a2b80f8cfdd8baf078a935e` |

The two baseline hashes were checked against commit `982fe2e4` before and after
the run and are unchanged. The candidate JSON is retained exactly as emitted,
without post-run annotation or modification. The coordinator reviewed the
negative comparison before authorizing the evidence commit. No CI, install or
release claim is made.
