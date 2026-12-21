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

Android verification uses the freshly built `xyz.waozi.inbe.verification`
package on a private API 35 x86_64 AVD. Seed the same two stores with `seed()`
from `launch-state.py`; never copy an owner's profile. Record cold starts and
warm Activity recreation while preserving the process. Compare the first
visible content frame with the settled card, selected category and navigation.
Check `ZXStartup` for the final viewport and inspect every decoded recording
frame for a black content flash. The moving sky is expected to animate.
