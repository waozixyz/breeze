# Practice on physical Android phones

Build 282 is the dual-ABI reference. Build 284 includes the [retained short drag](https://git.waozi.xyz/ziran/ziran/commit/7dfdc365d9113f4dfd8d6ca3c6d132347b0b57e3) and [NEON scan](https://git.waozi.xyz/ziran/ziran/commit/9dd5fc00261274bc14cf157f87a50f4e31389854). Both use the same Practice source. Build 283 also tried whole-slide caching. Its [Moto result](moto-banners.md#build-283) led to removal of that app change. These are development builds from a shared SDK checkout. Compare them as complete builds.

Run from Breeze with the offline debug `xyz.waozi.inbx` timing APK. Choose `pixel4a` or `moto` and a new directory for each run. The harness verifies the hardware, package absence, offline manifest and installed APK hash. It uninstalls the disposable package after each case. Pixel Yoga tests grant notification permission to that installation so Android 13's prompt cannot cover the first pose. The initial interrupted attempt was excluded. Evidence files record the starting battery and APK and ZX digests.

```sh
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk swipe build/pixel-swipes
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk full build/pixel-full
python3 -B benchmarks/practice-phones.py pixel4a build/breeze-timing-284.apk yoga build/pixel-yoga
python3 -B benchmarks/check-moto-banners.py
python3 -B benchmarks/check-practice-stages.py
```

The Moto uses ARMv7 at 720 × 1560. The Pixel 4a uses ARM64 at 1080 × 2340. Gestures scale by 1.5 on the Pixel, with a separate theme target. The Yoga probe matches the populated runner surface at 664 × 790 or 993 × 1076 respectively. Screenshots verify settled content. Swap completion alone cannot identify the first displayed pose. Player state verifies Android playback activity, without measuring audible cue alignment.
