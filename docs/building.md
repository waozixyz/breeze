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

## Store releases

The release number comes from the dated changelog and `./update_version.sh`.
From the Ziran root, build the three Android editions, the Play bundle and
the Chrome package when updating the extension. Use the same current source links. Use a clean staging
directory and the verified production Pages snapshot.

```sh
app=apps/waozi/breeze
sh "$app/android/current-tree.sh"
. "$app/android/version.properties"
export ZIRAN_ANDROID_SIGNING=unsigned
for edition in standard fdroid gplay; do
    suffix=-$edition
    if [ "$edition" = standard ]; then suffix=''; fi
    ZIRAN_ANDROID_EDITION=$edition sh "$app/android/build.sh" build
    mv "$app/build/breeze-unsigned.apk" "$app/build/inbe-$versionName$suffix-unsigned.apk"
done
ZIRAN_ANDROID_EDITION=gplay ZIRAN_ANDROID_BUNDLE="$PWD/$app/build/inbe-$versionName-gplay-unsigned.aab" \
    sh "$app/android/build.sh" build
sh "$app/chrome/build.sh" "$PUBLISHED_PAGES"
```

From Breeze, run `python3 android/check-bundle.py`. With `tools/packages` on
`PYTHONPATH`, run `python3 android/release.py` with `stage-unsigned` and then
`stage-bundle`. Commit the two checksum files and version changes. Once the
mirror matches, run **Sign Inner Breeze Android release** on master. Download
`signed-android` into `build/signed/`. Run `stage-play` for Play, `stage-chrome`
for Chrome and `stage-signed` for the three APKs. Each store has its own
checksum file, so an Android-only release can keep the existing extension.
Commit the checksums locally and run `python3 android/check-fdroid.py --candidate
--apk-dir build` with `ANDROID_HOME` set. Pushing `android/signed.sha256` starts
the Gitea release workflow, including its F-Droid verification and tag creation.

After verifying the mirrored public release, run **Publish Inner Breeze to
stores** once per destination with that version. The workflow uses the store accounts already
configured in Actions. Verify the
submission status and public listing separately before retrying any upload.

## Website

`site/` holds the pages of [innerbreeze.org](https://innerbreeze.org).
`site/index.html` is the landing page, `site/css/` its styles and
`site/static/` its public assets and supporting pages. To prepare a website-only
update, use the verified production Pages snapshot as the first argument and
a new directory outside the checkout as the second. The script verifies the Android APK against the signed checksums and the
public GitHub release. Desktop and Firefox retain their published versions.

```sh
python3 site/prepare.py "$PUBLISHED_PAGES" "$STAGING_DIR/pages"
```

The same site serves the released web app at `/build/web/`, the Telegram
variant at `/build/telegram/` and the package repository at `/apt/`. A page
update keeps those published files byte for byte. Compare every file with the
live site before and after publishing.

### Web app update

To update the browser app, compile from the current source and stage the full
site outside the checkout. Start with a verified snapshot of the live Pages
deployment. From the Ziran root, use fresh staging directories for these steps.

```sh
app=apps/waozi/breeze
sh "$app/android/current-tree.sh"
unset ZIRAN_WEB_ASSETS
python3 apps/waozi/practice/figure/pack-models.py "$app/assets/figure" "$STAGING_DIR/web/assets/figure"
./ziran build "$app/app.tsx" --target web -o "$STAGING_DIR/web/index"
python3 "$app/site/prepare.py" "$PUBLISHED_PAGES" "$STAGING_DIR/site"
python3 "$app/site/prepare-web.py" "$STAGING_DIR/site" "$STAGING_DIR/web" "$STAGING_DIR/pages"
```

The assembler places the runtime under a content-specific URL. The browser
downloads the compressed app in static parts and verifies the complete image
against the compiler digest. The browser loads each VRM directly from the
runtime's `assets/figure/` directory when a practice needs it. Verify that
Sun Salutation displays the moving figure on its mat. The existing
`/build/web/?legacy-origin=1` entry remains available for exporting old data.
Test the staging deployment and compare the deployed runtime files with
`build/web/source-build.sha256` before updating production. Keep the complete
verified Pages snapshot as the input to the next website or app update.

## History

This repository carries the original Inner Breeze application history. The
Ziran shell follows the imported Inner Breeze history. Its older sources
remain the reference for migrating data and behavior.
