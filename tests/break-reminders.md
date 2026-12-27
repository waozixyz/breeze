# Desktop break reminders

Open **Break reminders** from the notification-area menu or Profile's appearance
settings. Reminders start disabled. Each account or local identity owns its
settings; the daily activity total and daily skip survive an application restart.
Today's per-timer counters and the last seven completed days survive a restart
too. The settings page shows, per timer, **Last 7 days (taken / skipped /
postponed)** — taken includes natural rests — or **No break statistics yet**
while empty. `src/breaks/controller` exports `importBreakDays(rows, day)` for
the migration step: rows are legacy `break_days` rows already filtered to the
account's user (`localDate`, `breakType` 0 micro / 1 rest / 2 daily, optional
`taken`, `natural`, `skipped`, `postponed`, `updatedAt`); `day` is `today()`.
Rows for completed days fill missing days inside the window without touching
recorded history; rows for today are added to the live timers, so the call is
not idempotent. It returns whether anything was applied.
The three timers retain the legacy defaults: short break after 180 seconds of
activity with 30 seconds of rest, rest after 2700 seconds with 600 seconds of
rest, and a daily limit of 14400 seconds. Intervals, rest, postponement, prompt
counts and visible actions are configurable. Reading activity and counting a
short break toward the daily limit are explicit options.

`ziran/desktop` supplies aggregate OS idle time, suspend-inclusive uptime and
suspend-exclusive uptime. These queries include input in other applications.
No key, pointer, application or window activity is recorded. Only the actual
provider measures input and suspend; focus, frame cadence and civil-clock jumps
never substitute for these values. A long unsampled stall can establish at most
one second of recent input. Sufficient natural idle or suspend resets a rest
timer once per absence. Practice pauses reminder accounting and notices.

The due notice restores the existing main window without changing its page or
unmounting an editor. Postpone and Skip act on the pending timer. A timed rest
finishes on genuine desktop idle; the daily limit also offers Done. Closing to
the tray and Exit keep their existing behavior.

The settings page offers **Quiet for 15 minutes**, **Suspend for 15 minutes**
and **Resume reminders**. Quiet hides notices while activity and natural-rest
rules continue. An already due break remains pending unless natural rest
completes it. Suspension also excludes activity accounting. The deadline uses
the host's suspend-inclusive clock, so time asleep counts toward the 15 minutes.
The final suspended interval is excluded when accounting resumes. These modes
apply only to the current application session and reset for another identity
or after restarting. They do not change the saved enabled preference.

Linux X11 is the supported host for this increment. Other hosts report unavailable
or unsupported; there is no focus-based estimate. Imported sound or input-blocking
requirements prevent reminders from starting until the user changes those
options. They are preserved rather than silently downgraded. Damaged saved
preferences remain intact and disable reminder writes. Daily progress resets on
a change of local calendar day, without changing monotonic activity accounting.

Remaining legacy work includes reminder sounds, input-blocking modes, a separate
HUD/window, practice shortcuts within a reminder, and browser/Wayland/device
providers. This increment does
not establish full legacy or installed-target parity. Android Practice timers,
background playback and habit alarms are separate systems.

Run these serially from Breeze:

```sh
../../ziran/ziran/ziran check app.tsx
ZIRAN_ANDROID_SIGNING=debug ZIRAN_ANDROID_ABIS=arm64-v8a sh android/build.sh build
../../ziran/ziran/ziran build tests/break-rules.test.ts --target native -o /absolute/scratch/break-rules
/absolute/scratch/break-rules
../../ziran/ziran/ziran build tests/break-history.test.ts --target native -o /absolute/scratch/break-history
/absolute/scratch/break-history
python3 tests/tray-lifecycle.py --reminders --artifacts /absolute/scratch/breeze-reminders
python3 tests/session-navigation.py --case all --image /absolute/scratch/breeze-reminders/session-navigation --artifacts /absolute/scratch/breeze-navigation
```

The rules test uses controlled samples for boundaries, including suspend and day
rollover. The tray regression builds the production shell and uses real input,
real time, local storage and a private X server/notification host without external
network access. Its reminder check uses the actual settings switch, a full minute
of input from another X client while hidden, actual notice restoration, natural
idle completion, OCR of the notice and retained draft, real Postpone and Skip
actions followed by another full minute of actual input, and Daily Done from
restored near-limit local progress. It verifies disabled settings and daily
activity survive Exit/reopen. Navigation checks change a real guest reminder
preference, verify a new local account retains its independent defaults, and
verify sign-out restores the guest preference. The tray runner also checks normal
tray close/restore, running and paused Practice, host loss, Exit and reopen.

The Android APK build is required whenever reminder imports or host services
change. A source check alone does not validate Android host provider
registration; the APK build must link every imported host service.
An APK build does not establish installation or physical-device behavior.

Fresh pinned-package restoration is a separate check:
`python3 tests/package-restore.py --navigation --artifacts /absolute/scratch/breeze-pinned`.
Development links and installed module caches are held aside and restored by
that runner. None of these checks installs an application or uses owner data.
