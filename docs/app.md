# How Breeze works

Breeze runs the Practice, Diary, and Habits panels and their data providers in
one process. They use their ordinary stores and share the selected Entity
account and node. The linked activities in Habits open inside Breeze.

Practice's Tai Chi and Workout figures open `assets/figure/woman.vrm` and
`man.vrm` from the running app, so Breeze carries the same two CC0 models
([licence and source](../../practice/assets/figure/MODELS.md)) and its Android
build packages them.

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
spotlight can be replayed from either page. The [Lumi tab](../LUMI.md) opens chat with offline commands and optional
online responses. App search stays in Apps.

Lists reads live lists and tasks from the original local SQLite snapshot on
first use. It retains order, comments, completion and todo.txt priority. Edits
are stored locally per user with version-checked writes. The Library shows its
books on wooden shelves. Opening the Tao Te Ching plays a short cover animation
and continues at the saved page in a full-window reader on warm paper, with its
own light or dark mode. All 81 chapters of the original English edition are
split into pages that fit the window. Swipe, the arrow keys or the buttons
beside the page number turn pages. Each chapter shows its title once, on the
illustrated opening page. With images off, the title appears above the first
passage instead. The image switch keeps the reading position. The other tools
are contents, font size and typeface, margins and line spacing, and notes or
highlights on a selected passage. Position, settings and notes are local to the
selected user. Chapter notes from earlier versions apply to the whole chapter.
On Android, Radio
uses a single native player for the three original stations. It stops on loss
of audio focus, account change or host shutdown.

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
