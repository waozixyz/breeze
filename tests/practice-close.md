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

## Android device check

Use the development app and a blank test entry. Record the installed APK and
image digests. Type while Practice floats over Diary, drag the player, open and
cancel the confirmation, then expand, pause and resume. Verify the latest text
stays below the player and the confirmation receives the tap. Recheck the
button position after the keyboard moves. Press End once. Observe the screen,
playback service, session wake lock and app audio tracks separately. Repeat
after sending the running app to the background and returning. Keep the same
process alive and restore the test preferences and draft afterward.

### Moto e6 play, Android 9, development build 2.2.0-dev.209

The in-place update preserved the test entry. Both runs closed the player on
one End tap and preserved the last edit. Cancel, drag, expand, pause and resume
also passed. The paused clock stayed at 14:52 over 2.1 seconds.

| Starting state | First clear screenshot | Service absent | Wake lock absent |
| --- | ---: | ---: | ---: |
| Foreground | By 1,640 ms | Present at 962 ms, gone on follow-up | By 1,029 ms |
| Returned from background | By 1,493 ms | By 1,548 ms | By 1,603 ms |

The first foreground service check failed. The next observation found the
service gone without a second tap. Both runs left zero app audio tracks. A
separate five-minute session reached Results on its own and released the
service, wake lock and audio. No test established sustained music playback
with a downloaded track or screen timeout on battery power.

The intervals include ADB transport and capture. They bound observations and
cannot establish the first frame time or a speedup. These results apply only
to this development APK. The owner screenshot stays outside Git.

- APK SHA-256 `57af059c1cdd26e4d2babff1be59725ea2f439fe80ab71a860969f9e423420c5`
- `assets/app.zx` SHA-256 `b550deb471977da7c643160862af558ffc3ec77d6b755de8fe2a7bf8ea5643ca`
