# Breeze

Breeze is the Ziran shell for Practice, Diary, and Habits. Its tabs use the
published app interfaces and share the selected Entity account and node.

## Tabs

- Guide: Lumi onboards the shell. Her progress persists in the app-scoped
  `documents("breeze")` store.
- Practice, Diary, and Habits mount their published embedded panels.
- Profile: the shared Entity profile, including account, picture, language, and
  nodes. The Habits archive remains available for the active Habits account.

The Android upgrade reads Inner Breeze data through the installed app's
private, read-only migration provider. Breeze scopes imported preferences
and history to the matching account or local profile.

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Ziran root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Run local
source checks with `node_modules/.bin/tsc -p apps/waozi/breeze/tsconfig.json`
and `./ziran check apps/waozi/breeze/app.tsx`.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
