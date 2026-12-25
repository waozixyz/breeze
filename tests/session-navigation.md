# Local session navigation

Run `python3 tests/session-navigation.py` from the Breeze checkout. It builds
`tests/session-navigation.test.tsx`, which mounts the production `App`, then uses
actual pointer and text input on a private Xvfb display. A private HOME and
network namespace isolate generated Entity accounts and Habits documents.
Every child process is joined on success or failure. No desktop capture,
installation, live account or external data operation is involved.

The account case creates an account during fullscreen meditation, switches its
preferred node during another session, creates a habit on each node, returns
to the original local records, and signs out during fullscreen meditation.
It checks session reset and guest/account/node
data separation through the production embedded panels and public contracts.
The separate floating case checks actual expand-button input. Both run by
default; `--case account` and `--case floating` select them independently.
The floating assertion guards the native Expand hit target: clicking it must
return to the same running practice session without opening the end-session
dialog.

Use `--artifacts /absolute/path/outside/the/repository` to retain the native
fixture and streamed state log. `--image /absolute/path/to/fixture` explicitly
reuses a previously built fixture when developing only the Python input
runner; omit it for verification of changed application or fixture sources.
`--capture` saves only the private test window on failure (ImageMagick required).

Run `python3 tests/tray-lifecycle.py --artifacts /absolute/path/outside/the/repository`
for desktop tray lifecycle coverage. It builds the same production-shell fixture
with Breeze's production close handler. A private D-Bus notification host sends
real StatusNotifierItem and dbusmenu events; X11 sends WM_DELETE_WINDOW rather
than destroying the window. Actual pointer/text input creates a habit draft.
Private window crops and Tesseract check that the draft survives close/restore,
the meditation timer advances while hidden, and an explicit pause survives
hide/show. It also checks host-loss recovery, re-registration, clean Quit with
a hidden running session, saved habit data after reopen, and ordinary close
without a notification host. This verifies the native tray protocol, not the
appearance of any particular desktop panel. It needs the system Python's Gio,
Xvfb, xdotool, xwininfo, ImageMagick and Tesseract. All test processes are joined;
the private bus has no service activation directories. `--image` explicitly
reuses a fixture only for Python-runner development; omit it for a fresh check.

For a fresh dependency restore, run exclusively in the canonical checkout:

```
python3 tests/package-restore.py --artifacts /absolute/path/outside/the/repository --navigation
```

This temporarily moves aside `ziran.local.toml` and `modules`, uses a fresh
package cache, installs the unchanged lock, checks and builds the app, and
optionally repeats the native account case. Development files are restored in a
`finally` block even when a command fails. Coordinate this with other agents
before running, because they share the checkout. Committed `[sources]` pins
are restored from their specified revisions; this does not assert a
registry-only or anonymously downloadable dependency graph.
If an OS restore operation fails, the original development files remain in
the reported backup folder instead of being automatically deleted.

These checks establish local desktop behavior. They do not establish actual
installed-provider signatures, account UI flows, audio quality, Android
gestures/lock behavior, picture-in-picture or browser behavior.
