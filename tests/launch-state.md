# First-frame local state

Run `python3 tests/launch-state.py` from Breeze. The executable uses the normal
`build/launch-state` path. Profiles and recordings use managed temporary files
and are removed when the check finishes. `--image build/launch-state` reruns an
existing fixture without compiling; `--artifacts "$TMPDIR"` keeps captures for
inspection during the managed task.

The production shell must expose Tai Chi and the saved
Diary/Habits/Practice/Lists pins in its first frame callback and every later
callback. The banner and Start-button bounds must remain unchanged from the
first measured layout through the settled screen. This geometry check does
not assert image decode readiness; inspect the first visible artwork separately.
One case reads the atomic home-card document; another reads a
completed legacy import receipt. Both use real local SQLite/document storage,
an isolated profile, a private Xvfb display and a network namespace.

Android verification uses the freshly built `xyz.waozi.inbx`
offline, debuggable ARMv7 package on the USB Moto e6 play. Hold the shared
Moto lock, refuse any pre-existing install and remove the test package afterwards. Seed the same two stores with `seed()`
from `launch-state.py`; never copy an owner's profile. Record cold starts and
warm Activity recreation while preserving the process. Compare the first
visible content frame with the settled card, selected category and navigation.
Check `ZXStartup` for the final viewport and inspect every decoded recording
frame for a black content flash. The moving sky is expected to animate.

## X11 recording check, 2026-12-26

The test window now uses the same theme background as the production window.
At 360 × 800 both profiles kept the first banner bounds (26, 95, 306, 306)
and Start bounds (20, 614, 155, 48). In the two 210-frame private recordings
at 30 fps, the first painted background appeared at frame 8, followed by
content at frames 19 and 18 respectively. Mean gray changed from 245.9 to
171.7 in a single frame with no intermediate fade. Before matching the theme
the background measured 254.9. Both recordings therefore still show about a
third of a second of plain background. This only measures the Xvfb launch.
