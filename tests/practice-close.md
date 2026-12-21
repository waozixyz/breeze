# Floating Practice close

Run `sh tests/check-practice-end-shell.sh` for [the full application test](practice-end-shell.md).
It checks that End removes the player immediately and the rendered timer obeys Pause.

Run `sh tests/check-practice-close.sh` from Breeze. It compiles the production
shell with a small fixture and dispatches native touch events under private Xvfb,
with isolated local storage and networking disabled. It checks the painted full
circular border, all pixels of the 44×44 touch area, ×/Cancel/×/confirm, continued
clock after Cancel, paused-session close, resize, drag, expand, ordinary pause,
repeat input and Diary draft preservation. Both tests remove their temporary
profiles and instrumented UI executables when they exit.

Run `node tests/practice-close-lifecycle.mjs` to exercise the actual Practice
shutdown function bodies with observable resource boundaries. It checks seven
runner dispatches, Cancel, stale/system PiP guards, and once-only runner shutdown
and PiP/background deactivation. This boundary check does not measure Android
provider resources or audio output.

These are local checks. They do not verify Android's native editor overlay,
installation or a released build. The owner screenshot stays outside Git.
