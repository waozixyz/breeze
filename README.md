# Breeze

Breeze runs the Practice, Diary, and Habits panels and their data providers in
one process. They use their ordinary stores and share the selected Entity
account and node. The linked activities in Habits open inside Breeze.

## Navigation

Breeze uses the [shared Apps launcher](../apps/README.md). New home bars pin
Lumi, Habits and Practice. Apps stays accessible with any number of pins,
including zero. Search by name, choose a list or grid, and use the pencil to
pin or unpin. Drag a handle or use its arrow keys to reorder pins. Layout and
pins belong to the selected Entity identity or local user. Profile and Settings
sit above search in Apps. Profile contains the Habits archive and one achievement
tab per app. Open a linked habit’s day to view or edit its practice sessions.
Open Profile → Appearance to choose light, dark or system colors. Use a preset
accent or enter a hex color, set corner rounding from 0 to 24 px and choose
compact, standard or comfortable spacing. The same Material theme applies to
Breeze and its embedded screens. Text size, contrast, motion and navigation
placement are in the same dialog. Breeze saves the layout and custom theme
per account on this device. Settings exposes Practice preferences. The Lumi
spotlight can be replayed from either page. The [Lumi tab](LUMI.md) opens chat with offline commands and optional
online responses. App search stays in Apps.

Lists reads live lists and tasks from the original local SQLite snapshot on
first use. It retains order, comments, completion and todo.txt priority. Edits
are stored locally per user with version-checked writes. The Library includes
all 81 chapters of the original English Tao Te Ching edition. Reading position,
type size and chapter notes are local to the selected user. On Android, Radio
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

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Ziran root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Debug builds link
the sibling apps and their portable UI dependencies from this checkout before
compiling, so the installed app includes current source changes. Run local
source checks against those links from the SDK root.

```sh
sh apps/waozi/breeze/android/current-tree.sh
PATH="$PWD/node_modules/.bin:$PATH" python3 tools/check-installed-types.py apps/waozi/breeze/tsconfig.json
./ziran check apps/waozi/breeze/app.tsx
```

## Website

`site/` holds the pages of [innerbreeze.org](https://innerbreeze.org).
`site/index.html` is the landing page, `site/css/` its styles and
`site/static/` the files served unchanged. Publishing fills in the release
version, the Android download and a cache key for `${version}`,
`${android_apk_asset}`, `${android_apk_label}` and `${asset_version}`.

The same site serves the released web app at `/build/web/`, the Telegram
variant at `/build/telegram/` and the package repository at `/apt/`. A page
update keeps those published files byte for byte. Compare every file with the
live site before and after publishing.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
