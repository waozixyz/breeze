# End a floating Practice session in Breeze

Run `sh tests/check-practice-end-shell.sh` from the Breeze checkout. The test
checks the app entry point, compiles a temporary native UI runner, then starts
`app.tsx` under private Xvfb with isolated storage and networking disabled.
The native frame clock advances in 125 ms steps.

The test starts meditation, switches to Diary, replaces the draft, resizes the
window and drags the player. It finds an exposed point in the editor through
native hit testing so a floating control can cover the center of the field.

- Cancel consumes the tap and returns to the same player. Over 1.5 seconds the
  visible running countdown must decrease by one or two seconds. A paused
  countdown must stay unchanged.
- End consumes the tap and removes the dialog, picture and floating player
  before the next frame. Tapping the former button again cannot end a second
  session. The latest draft survives all three actions.
- The user can start another session without restarting Breeze.

The running case uses the visible minimize control. Fullscreen mode hides
navigation while paused, so the paused case invokes the retained Diary launcher
callback. Both cases use native touch dispatch for End and Cancel. Android
keyboard layering, audio and service shutdown require a separate phone test.
