# Habits row refill on Moto e6 play

The largest content gap in this diagnostic run was 346.42 ms. The UI thread
spent most of the adjacent refresh building the tree. Only 320 of 1,515 nodes
came from restored regions. The next Android draw and buffer swap took 6.50 ms.
The rendering and UI threads can overlap, so these values do not add up to the
presentation interval.

| Sample during the second upward fling | Time (ms) |
| --- | ---: |
| Prepare and build tree | 247.98 |
| Finish tree through style settlement | 18.67 |
| Complete tree refresh, including both stages above | 268.31 |
| First layout after refresh | 30.29 |
| Next draw and swap | 6.50 |

## Reproduction

Use the offline ARMv7 Android AOT timing package with the 200-habit guest
fixture in `moto-habits.py`. On the Habits surface, perform the standard
200 ms upward and downward swipes, then three pairs of the 90 ms flings
from y=1300 to 250 and back at x=582. Use the script's normal settling
interval between gestures. Take successive actual presentation times from
SurfaceFlinger within each gesture. The five intervals over 50 ms followed
by wide content damage were 121.30, 173.19, 207.80, 346.42 and 190.47 ms.
Four more ended with narrow scrollbar damage and can include idle time.

This was a single diagnostic run on Breeze `d5ee74339` with local Ziran
sources during renderer development, before the flex and CSS changes.
Temporary monotonic timestamps surrounded `zx_ui_tree_refresh` and the
first `bundle_layout_all` call. The build interval started before saving
the previous tree and ended when `build` returned. The restored count sums
descendants transferred by `restore_region`. The final APK omits those
probes. `ZX_FRAME` still provides draw and swap duration in timing builds.
The run identifies expensive work but cannot establish a release speedup.
