# Carousel release callback on Moto e6 play

Each variant ran on the same USB phone in a disposable, debug-signed
armeabi-v7a package built with `-O2`. Each of five process starts opened
Wim Hof Breathing. After three seconds, four 245 ms swipes from (595, 515)
to (126, 515) advanced through the meditation category and back to Wim Hof.
Each swipe had at least 800 ms to settle. The first launch of each build
also captured the screen before and after each swipe. The baseline dismissed
onboarding on that launch. Each build’s first launch had an unusually slow first
callback. All samples are included in `moto-carousel-release.csv`.

Temporary monotonic timers around `zx_ui_pointer_up` in `finish_page`
measured callback wall time, including tree refresh and layout. They exclude
the slide animation, subsequent GPU work and display latency. The baseline
used Practice 735601df with the original property and tree paths. The `after`
build used the property and control caches in Breeze e1bd3dea8. The `focus`
build also retained animated banner groups and checked full class masks
before treating focus changes as relevant to a style. Timers were removed
from the final build.

| Median | Before | After | Focus |
| --- | ---: | ---: | ---: |
| First switch to Meditation | 43.62 ms | 42.78 ms | 27.80 ms |
| Tree refresh during that switch | 35.88 ms | 34.78 ms | 19.50 ms |
| Layout during that switch | 5.95 ms | 6.10 ms | 6.31 ms |
| Property reads during that switch | 495 | 451 | 302 |
| All 20 callbacks per variant | 41.04 ms | 39.21 ms | 35.32 ms |

The first-switch median met the 30 ms target across five process starts.
Four first switches took 26.77–28.04 ms. The first launch after installing
took 69.89 ms. This small sample leaves uncertainty about cold launches
and later switches.
