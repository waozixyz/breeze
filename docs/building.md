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
`site/static/` its public assets and supporting pages. To prepare a website-only
update, use the verified production Pages snapshot as the first argument and
a new directory outside the checkout as the second. The script takes the
release version and APK link from the published homepage and generates a
cache key from the new website files.

```sh
python3 site/prepare.py "$PUBLISHED_PAGES" "$STAGING_DIR/pages"
```

The same site serves the released web app at `/build/web/`, the Telegram
variant at `/build/telegram/` and the package repository at `/apt/`. A page
update keeps those published files byte for byte. Compare every file with the
live site before and after publishing.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
