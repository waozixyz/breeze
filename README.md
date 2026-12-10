# Breeze

Breeze keeps the Waozi apps in one place: one Entity account, one storage
identity, every app in its own title-area tab. The shell is a new Tao app;
it embeds each sub-app through its published public contract and never
copies app state.

## Tabs

- Guide: Lumi onboards the shell. Her progress persists in the app-scoped
  `documents("breeze")` store.
- Profile: the Entity account section, shared with every embedded app.
- Practice, Diary and Habits: open when each app package publishes its
  embedded entry. The tabs bind the published panels through the installed
  links contract only, never private copies.

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Tao root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Run local
source checks with `node_modules/.bin/tsc -p apps/waozi/breeze/tsconfig.json`
and `./ziran check apps/waozi/breeze/app.tsx`.

## History

This repository carries the original Inner Breeze application history. The
Tao shell replaces its tree and keeps the import as the first commit; the
legacy sources stay read-only references for behavior ports.
