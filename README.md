# Breeze

Breeze keeps the Waozi apps in one place: one Entity account, one storage
identity, every app in its own title-area tab. The shell is a new Tao app;
it embeds each sub-app through its published public contract and never
copies app state.

## Tabs

- Guide: Lumi onboards the shell. Her progress persists in the app-scoped
  `documents("breeze")` store.
- Practice and Diary: the published embedded panels of the installed apps,
  bound through the `xyz.waozi.habits.links` contract only, never private
  copies.
- Profile: the Entity account section, shared with every embedded app.
- Habits: opens when its embedded package publishes.

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Tao root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Run local
source checks with `node_modules/.bin/tsc -p apps/waozi/breeze/tsconfig.json`
and `./ziran check apps/waozi/breeze/app.tsx`.

## History

This repository carries the original Inner Breeze application history. The
Tao shell replaces its tree and keeps the import as the first commit; the
legacy sources stay read-only references for behavior ports.
