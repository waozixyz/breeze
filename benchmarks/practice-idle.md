# Practice home at rest

`sh benchmarks/practice-idle.sh` builds the native Breeze shell, opens an
isolated offline profile on Xvfb and compares pixels in a banner region at the
ends of each interval. It samples the process CPU ticks from `/proc` and moves
the pointer inside the private display after the two idle intervals.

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
size at 30 seconds. The clock test in Practice checks the exact cutoff,
input renewal, resume without a time jump and a clock reset. Pixel sampling
cannot establish every intermediate frame or wake latency.
