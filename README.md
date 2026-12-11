# Breeze

Breeze runs the Practice, Diary, and Habits panels and their data providers in
one process. They use their ordinary stores and share the selected Entity
account and node. The linked activities in Habits open inside Breeze.

## Navigation

The bottom navigation opens Practice, Diary, Habits, and the shared Entity
Apps tab. Apps includes the Habits archive for the active Habits account.
Practice opens with category tabs above its session carousel. Breeze uses the
same anchored Lumi spotlight guide as Habits. The guide can be skipped and
reopened from Apps. Its progress
persists in the app-scoped `documents("breeze")` store.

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
source checks with `node_modules/.bin/tsc -p apps/waozi/breeze/tsconfig.json`
and `./ziran check apps/waozi/breeze/app.tsx`.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
