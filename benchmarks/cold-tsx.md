# Fresh source-to-ZX builds on Omega

The median of three fresh compiles was **2.538 seconds for Breeze** and **1.020 seconds for Practice**. These are starting measurements for each app, taken with different compiler builds during development. They cannot establish a speedup. The host is a Ryzen 9 9950X running other work.

Each sample launched the compiler directly with an empty build cache and a new output path. Source dependencies were prepared first. The OS page cache was left alone. Each build included its module bodies and ZX output. The measurements exclude compiling the compiler, linking the native Linux host, and installing or launching the app.

From the Ziran checkout, use the [cold build runner](https://git.waozi.xyz/ziran/ziran/commit/79b74e3a4f2b81daa7d3477aabcd5e41a78a2efa) with a new destination for each capture.

```sh
runner=tests/benchmarks/platform-runners/compiler-speed-analysis/measure-cold.py
python3 -B "$runner" build/breeze-before.json ../../waozi/breeze/app.tsx --direct --runs 3
python3 -B "$runner" build/practice-before.json ../../waozi/practice/app.tsx --direct --runs 3
```

All eight images passed inspection. Each app produced identical bytes across three timed builds and one separate profile. [Samples](cold-tsx.json) include compiler and image hashes, timings, and exclusive times summed by phase. In the Breeze profile, type checking took 566 ms and lowering inside the encoder took 535 ms. These times belong to the separate 3.62 second diagnostic run. Use the same source inputs and `--baseline` on the next capture to verify output before comparing times.
