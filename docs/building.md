# Building Breeze

## Development

Run `./ziran run apps/waozi/breeze/app.tsx` from the Ziran root. Build the
Android app with `sh apps/waozi/breeze/android/build.sh build`. Debug builds link
the sibling apps and their portable UI dependencies from this checkout before
compiling, so the installed app includes current source changes. Run local
source checks against those links from the SDK root.

The development links include Practice's `assets`, `gltf` and `three` modules
for loading and rendering its VRM figures in both Practice and Breeze.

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
