# Native Practice banners on Moto e6 play

Run from Breeze. Use the ARMv7 offline `xyz.waozi.inbx` timing build in
[the benchmark guide](README.md) with input and frame timing enabled. The
Android wrapper writes `build/breeze-timing.apk` and shares staging with
other Android builds. Coordinate the build window before starting it.

```sh
python3 -B benchmarks/check-moto-banners.py
python3 -B benchmarks/moto-banners.py build/moto-banners-run
```

Use a fresh output directory. The driver waits up to ten minutes for the
Moto lock, checks the device and package, verifies the installed APK hash,
and removes the test package on exit. It saves `identity.json` and
`banners.json` without snapshots of the screen. The test checks the local
Entity theme in the guest database including its write-ahead log. Each
mode covers a full loop through Meditation and Workout. Yoga and Tai Chi
have one card each, so swiping must keep the selection. Their tab changes
are timed separately. No new selection is required on the initial launch.

* Each idle sample spans three one-second sleeps plus SurfaceFlinger queries.
  `snapshot_elapsed_s` includes ADB overhead. Idle means no input while the
  banner remains visible. Total process PSS in KiB is sampled after each
  idle window, outside timing. These snapshots do not establish peak memory.
* Active windows start at native swipe down or the upper bound of tap time
  and end 500 ms after the upper bound of release. `longest_silence_ms`
  includes both edges. Presentation intervals require both timestamps
  inside the window. A gap over 1.5 reported refresh periods counts as jank.
  Percentiles use nearest rank. Empty intervals have no jank percentage.
* `render_swap` measures successful native frames from render start through
  swap return. `three_draws` records populated draws, dimensions and mesh
  counts. Neither establishes which pixels were displayed. The first fresh
  presentation requires a ready fence at or after native down. An ongoing
  animation can supply it. Input-to-swap starts at release, and the next
  presentation after that swap can still be an older queued buffer.
  Unassociated releases remain unassociated.
