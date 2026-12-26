# How Breeze works

Breeze runs the Practice, Diary, Habits and Routines panels and their data providers in
one process. They use their ordinary stores and share the selected Entity
account and node. The linked activities in Habits open inside Breeze.

Open **Apps → Routines** to create a daily checklist or choose Sun Salutation,
Meditation, Breathing break, Tai Chi or Move and meditate. You can edit the
steps and schedule before saving. Guided steps open Practice. A saved session
for that activity on the same day counts, including one finished earlier.
Leaving without saving does not complete the step.

Choose **Routines feedback** on Today to record test results and comments.
The draft stays on this device for the selected profile. Use **Review → Copy feedback**
and paste the report into a message. Nothing is sent automatically. Choose
**Clear draft** and confirm to remove your answers.

Practice's Tai Chi and Workout figures open `assets/figure/woman.vrm` and
`man.vrm` from the running app, so Breeze carries the same two CC0 models
([licence and source](../../practice/assets/figure/MODELS.md)) and its Android
build packages them.

## Pair devices on a local network

Connect both devices to the same local network. On the signed-in device,
open the account settings and choose **Add a device · LAN**. Enter your
PIN if prompted. On the new device, choose **Pair with another device · LAN**
and paste the pairing code. Compare the six digits on both screens before
confirming on each device. Cancel if they differ.

The transfer shares the account key directly. It leaves profile and app sync
off on the receiving device. Pairing is available on Linux and Android.

## Navigation

Breeze uses the [shared Apps launcher](../../apps/README.md). New home bars pin
Lumi, Habits and Practice. Apps stays accessible with any number of pins,
including zero. Search by name or switch between list and grid. Hold an app
or press F2 to edit. Drag a card to rearrange pins or move it between groups.
Use the plus and minus buttons to pin or unpin, or the arrow keys to move a
pinned card. Choose Done or press Back to finish. Layout and pins belong to
the selected Entity identity or local user. The top-right picture opens
Profile, which contains Settings, the Habits archive and one achievement
tab per app. Open a linked habit’s day to view or edit its practice sessions.
Open Profile → Appearance to choose light, dark or system colors. Use a preset
accent or enter a hex color, set corner rounding from 0 to 24 px and choose
compact, standard or comfortable spacing. The same Material theme applies to
Breeze and its embedded screens. Text size, contrast, motion and navigation
placement are in the same dialog. Breeze saves the layout and custom theme
per account on this device. Settings exposes Practice preferences. The Lumi
spotlight can be replayed from either page. The [Lumi tab](lumi.md) opens chat with offline commands and optional
online responses. App search stays in Apps.

Lists reads live lists and tasks from the original local SQLite snapshot on
first use. It retains order, comments, completion and todo.txt priority. Edits
are stored locally per user with version-checked writes.

More apps lists Inkfinity as coming soon. Existing Library positions, notes and
reader preferences stay in the original per-user storage. Diary remains in Apps.
Werkzeug opens on F-Droid for F-Droid installs and on its website for direct
installs and desktop or web users. There is no verified Google Play listing.

On Android, Radio
uses a single native player for the three original stations. It stops on loss
of audio focus, account change or host shutdown.

## Syncing across versions

Update all your devices before editing the same Diary entry or habit on two
of them. An older version can discard unsynced text or a tick when the other
device sends its changes first. Until both devices are updated, let each one
finish syncing before you switch.

## Upgrading from Inner Breeze

On Android, the upgrade requires the original `xyz.waozi.inbe` package and
the signing identity of the installed edition. On Linux, Breeze reads the
released profile under `$XDG_DATA_HOME` or `~/.local/share`. Both read a
private SQLite snapshot, including committed WAL data, or the earlier
plain-text breathing sessions when there is no database.

Breeze imports the oldest local user's Practice sessions, including
tombstones and meditation totals, through Practice's embedded provider.
The import requires the matching Entity owner and node for synced history,
or the original device-local user while signed out. Practice also receives
available awards and preferences. Diary imports day manifests, chunks and
legacy media metadata. Breeze verifies the length and SHA-256 of original
Diary and media files before sending their bytes in local-only batches.
Habits imports definitions, days, entries, changes, rewards, wallet records,
and supported settings from the same database. Each import receipt follows
durable acceptance by the corresponding provider.

Ambiguous databases, unsupported schemas or rows, and missing local-only photo
originals leave the import incomplete. Breeze reads one legacy profile per
installation. Photos available only on the server depend on the selected
account's sync. Preview caches and older web or Windows stores are outside
this migration path.
