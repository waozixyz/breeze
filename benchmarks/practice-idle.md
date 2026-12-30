# Practice home at rest

Run `sh benchmarks/practice-idle.sh` from Breeze on Linux. It builds the native
app once and runs two offline profiles under separate Xvfb servers. The first
uses normal animation. The second disables GTK animations. Each has a fresh
home, data directory and namespace, with the welcome guide marked complete.

Use `sh benchmarks/practice-idle.sh --audio` to check audio on the same build
before measuring idle CPU. This adds a separate offline guest profile and a
private PipeWire server with a null sink. It requires `dbus-run-session`,
`pipewire`, `wireplumber` with the policy profile, `pipewire-pulse`, `pactl`
and `parec`. Xvfb, xdotool, ImageMagick and unprivileged user and network
namespaces are required for the idle check.

The audio test opens Meditation with a local 500 Hz tone. It checks the sink
monitor while playing, hidden and restored, repeats those states after an
explicit pause, then resumes. Each state gets 800 ms to settle before ten
100 ms samples. This tests sustained playback and pause state. Short gaps
during transitions can escape detection.

Practice c904745d removed the old 30-second timeout. Visible Home should keep
moving. The benchmark samples a 320 × 180 banner crop once a second, checks
motion again after 34 seconds, unmaps the window for 18 seconds and maps it
again. Normal animation must produce two distinct changes within three seconds
of restore so a single expose repaint cannot pass. Reduced motion should stay
still throughout. The hidden measurements read only `/proc`, without requesting pixels or adding app callbacks.

CPU is process user plus system time as a percentage of one core. Voluntary
context switches count only the main thread and are a proxy for polling.
After the first two seconds, each eight-second hidden interval must stay below
5% CPU and 30 switches per second. These limits distinguish idle service polls
from the observed 60 Hz loop. They apply to this empty offline fixture. They
do not set a budget for active audio, pending writes or foreground rendering.

## X11 measurements on 2026-12-30

Breeze b91589f3f and Practice cdd34865 started with the old test failing
because normal motion continued through both supposed idle intervals. On the
same Linux host, hiding the window gave the following measurements. The first
column covers seconds 2–10 after unmapping. The last covers seconds 10–18.

| Build | CPU 2–10 s | Main switches 2–10 s | CPU 10–18 s |
| --- | ---: | ---: | ---: |
| Original | 6.25% | 489 | unmeasured |
| AppState read without X11 delivery | 10.49% | 488 | unmeasured |
| Paused clock, page preparation enabled | 35.72% | 270 | 0.37% |
| Paused clock, hidden preparation deferred | 0.75% | 65 | 0.87% |
| Repeat with the same executable | 0.62% | 65 | 0.62% |

Both runs changed all four samples after restore. With GTK animations disabled,
all visible samples stayed still, including after restore. Hidden CPU with that
preference was 0.87% then 0.75% in the first run and 0.75% then 0.87% in the repeat.

The X11 host was already suppressing presentation. React 15a6e53 forwards
visibility to AppState. Practice b9abb3ea pauses the clock while preserving the
mounted scene. When animation stops, quiet frames can start speculative page
builds. Breeze now defers these while hidden. The service polls and session
callbacks still run. The first two seconds included transition work (15.99%
CPU in the first fixed run and 8.49% in the repeat).

These are local development builds with linked modules and concurrent SDK
work. The first and last executable SHA-256 values were
`a79c4bf7cebf99ccf6699c4bba06e0619b5f3383055fbcca6ed1e051dcbe1035` and
`3e183b9bca1ca051cb4f3d307ff7558443f1b4f1463761ac870a4acc26397383`.
Xvfb foreground CPU varies with software rendering and system load. The
samples establish motion across intervals, not first-frame latency.

## Stationary canvas deadlines

Practice 1c593d35 uses the frame deadline exposed by Three db5fb59f when
banner canvases are inactive or still. The scheduler can sleep immediately
instead of polling for quiet frames. Window events can still wake it early.

| Profile | Main switches 0–2 s | CPU 0–2 s | CPU 2–10 s | CPU 10–18 s | Two changes after restore |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | 12 | 6.00% | 0.37% | 0.62% | 791 ms |
| Normal repeat | 16 | 8.49% | 0.37% | 0.50% | 959 ms |
| Reduced | 19 | 1.00% | 0.50% | 0.62% | Still |
| Reduced repeat | 11 | 0.50% | 0.62% | 0.37% | Still |

The previous two runs recorded 47 and 41 main-thread switches during the
normal transition and 42 and 43 with reduced motion. The reduction in polling
was consistent. Transition CPU overlapped the previous range. Both normal
runs changed all four later samples after restore. Capture time is included.
Active software rendering remained expensive on Xvfb, using 369% of one core
initially and 136% after 34 seconds in the repeat.

The two locally linked native builds had SHA-256 values
`5b56e107c4a58b2761f126eefce2eb7f98eee686f4b7185588f3851dd398c859` and
`75d71d055df1509d02ab7f4e4e133a48a8619e9a366a03c03dd5961269fbee03`.
The repeat included `--audio`. All playing samples measured at least 5243
in 16-bit amplitude at 500 Hz, including while hidden and after resume.
All paused samples measured zero, including after restore.

## Historical 30-second cutoff

The earlier test used only the ends of each interval and pointer input.

On 2026-12-26, Breeze 7b1a10b62 with Practice 253f34ba produced executable
`6a0bcacf2c6f7e4542b63ce1bf296271f92d88e74c2714bbc6d5f3660a0aca81`.
The local SDK was under concurrent development. These are single runs.

| Interval | Wall seconds | CPU seconds | % of one core | Pixels changed |
| --- | ---: | ---: | ---: | --- |
| Active | 4.026 | 1.26 | 31.30 | yes |
| After 34 s | 8.016 | 0.45 | 5.61 | no |
| After 42 s | 10.013 | 0.02 | 0.20 | no |
| After input | 3.016 | 1.28 | 42.44 | yes |

Before setting callback deadlines the first idle interval consumed 0.62 CPU
seconds in 8.028 seconds (7.72%). With deadlines on the layers and prefetch
only, it consumed 0.53 in 8.017 (6.61%). Neither earlier run sampled the later
10 seconds. The later 0.20% reading cannot establish an improvement of that
size at 30 seconds. The old clock test in Practice checked the exact cutoff,
input renewal, resume without a time jump and a clock reset. Pixel sampling
cannot establish every intermediate frame or wake latency.
