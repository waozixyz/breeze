# Breeze

Breeze is the Ziran shell for Practice, Diary, and Habits. Its tabs use the
published app interfaces and share the selected Entity account and node.

## Tabs

- Guide: Lumi onboards the shell. Her progress persists in the app-scoped
  `documents("breeze")` store.
- Practice, Diary, and Habits mount their published embedded panels.
- Profile: the shared Entity profile, including account, picture, language, and
  nodes. The Habits archive remains available for the active Habits account.

## Upgrading from Inner Breeze

On Android, the upgrade requires the original `xyz.waozi.inbe` package and
the signing identity of the installed edition. On Linux, Breeze reads the
released profile under `$XDG_DATA_HOME` or `~/.local/share`. Both read a
private SQLite snapshot, including committed WAL data, or the earlier
plain-text breathing sessions when there is no database.

Breeze imports the oldest local user's Practice sessions, including
tombstones and meditation totals, through the installed Practice provider.
The import requires the matching Entity owner and node for synced history,
or the original device-local user while signed out. Practice also receives
available awards and preferences through its installed contract and the
embedded settings interface. Diary day manifests, chunks and legacy media
metadata are sent through the installed Diary import contract. Breeze verifies
the length and SHA-256 of original Diary and media files before sending their
bytes in local-only batches. Diary needs a migration-capable provider. Each
import receipt follows durable acceptance by the corresponding provider.

The tabs use the installed providers for durable records. Habits can import
an exported Breeze backup from its own profile. Synced Diary and Habits
history can also load through their matching Entity accounts. Automatic Habits
migration still requires the matching reader and installed provider package.
Ambiguous databases, unsupported rows or missing local-only photo originals
leave the import incomplete. Other local profiles, preview caches, server-only
photo objects, and older web or Windows stores need separate verification
before replacing an install.

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Ziran root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Run local
source checks with `node_modules/.bin/tsc -p apps/waozi/breeze/tsconfig.json`
and `./ziran check apps/waozi/breeze/app.tsx`.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
