# Carousel release callback on Moto e6 play

Each variant ran on the same USB phone in a disposable, debug-signed
armeabi-v7a package built with `-O2`. Each of five process starts opened
Wim Hof Breathing. After three seconds, four 245 ms swipes from (595, 515)
to (126, 515) advanced through the meditation category and back to Wim Hof.
Each swipe had at least 800 ms to settle. The first launch of each build
also captured the screen before and after each swipe. The baseline dismissed
onboarding on that launch. Both first launches had an unusually slow first
callback. All samples are included in `moto-carousel-release.csv`.

Temporary monotonic timers around `zx_ui_pointer_up` in `finish_page`
measured callback wall time, including tree refresh and layout. They exclude
the slide animation, subsequent GPU work and display latency. The baseline
used Practice 735601df with the original property and tree paths. The updated
build used the Practice and Ziran paths pinned alongside this report.

| Median | Before | After |
| --- | ---: | ---: |
| First switch to Meditation | 43.62 ms | 42.78 ms |
| Tree refresh during that switch | 35.88 ms | 34.78 ms |
| Layout during that switch | 5.95 ms | 6.10 ms |
| Property reads during that switch | 495 | 451 |
| All 20 callbacks per variant | 41.04 ms | 39.21 ms |

Five starts give limited evidence for a timing improvement. The reduction
in property reads repeated on every run. The current callback goal is 30 ms.
