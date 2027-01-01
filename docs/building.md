# Building Breeze

## Repository layout

`app.tsx` is the Ziran entry point. It connects the app shell to the embedded
Practice, Habits, Diary and Lumi modules pinned in `ziran.toml` and `ziran.lock`.

- `src/shell` holds shared state, the guide, the mini player and tray integration.
- `src/navigation` contains the launcher, pins and bottom bar.
- `src/profile` contains appearance, themes and achievements.
- `src/library`, `src/lists` and `src/radio` each keep their views, data and artwork together.
- `src/i18n` holds the locale selector and translations. `src/migration` imports existing data.
- `assets` contains shared artwork and practice models.
- `android`, `extensions` and `site` contain platform integrations.
- `tests` holds test entry points, fixture styles and their runners.
- `benchmarks/react-native` hosts the production breathing components for comparison with stock React Native. The stock build writes generated files to `build/rn`.
- `linux/package.sh` builds the relocatable Linux package, see below.
- `release` builds and verifies the distribution packages. GitHub and Gitea workflows live in their respective workflow directories.

## Linux package and Taiji

`linux/package.sh` writes `build/taiji/inner-breeze`: the portable `breeze.zx`, its
runner, the native services that Breeze needs, compiled code and Practice's
figures. The folder can move as a whole. Taiji installs it as `/bin/breeze.zx`
and keeps the data in the guest home. `python3 benchmarks/taiji-frames.py
build/taiji/inner-breeze` measures starts, frames and page changes on a private
display. Use one with a graphics card, software rendering says nothing about it.

The script first builds `build/breeze.zx` and then compiles machine code for it,
which takes minutes. If the SDK changes meanwhile, the second command stops with
"run it again". Repeat only that command: it takes the finished code from its cache.

Taiji's window is a nested X server, where OpenGL falls back to software. Set
`ZIRAN_X11_GPU=device` to draw on the graphics card there. Without a card the app
still runs, only slower. `--until tabs-first --starts 1` keeps the benchmark short on a slow display.

## Checking shared React Native components

Keep portable views in `src` and pass in theme values, translated labels and
callbacks from the app shell. The shipping app uses Ziran on every platform.
The stock React Native project under `build/rn` is generated for comparisons.

From the Breeze root, run `sh benchmarks/react-native/stock.sh setup` once to
install the comparison toolchain. Run `sh benchmarks/react-native/stock.sh src`
to type-check the production navigation components and verify their paths in
the Android Metro source map. Run `../../ziran/ziran/ziran run tests/shared-navigation.test.ts`
to execute the same entry with Ziran and check tab selection and Back. The
fixture covers shared components. It does not build the complete app with Metro.
Run `python3 tests/session-navigation.py` for native input and window tests
against the production shell on a private display.

Run `sh benchmarks/react-native/stock.sh session` to type-check and bundle the
actual breathing benchmark. Its source map must contain exactly one copy of
each shared session module from `../practice/runners`. Edit the session layout,
phase math, countdown, settings, playback and dialog actions there. The benchmark
supplies its own start and result controls, storage, audio, animation driver and
modal host. Production keeps its native disc updates and picture-in-picture.
From `../practice`, run `python3 tests/minimize-button.py pattern-session`
to exercise the compiled controls and dialogs on a private display.

## Development

Run `./ziran run ../../waozi/breeze/app.tsx` from the Ziran root. Build the
Android production candidate with `sh ../../waozi/breeze/android/build.sh build`.
The default is unsigned; installation requires the existing production signing key.
For an explicitly requested separate local installation, build with
`ZIRAN_ANDROID_SIGNING=local`, then run `sh android/local-sign.sh` from Breeze.
This produces `build/breeze-local.apk`, named **Inner Breeze Latest**, with a
separate package ID and persistent local signing key. It keeps all app features
and leaves the store app's data intact. The local key defaults to
`~/.config/breeze/android`; set `BREEZE_ANDROID_LOCAL_KEYS` to choose its folder.
Development builds require an explicit `ZIRAN_ANDROID_SIGNING=debug` and link
the sibling apps and their portable UI dependencies from this checkout before
compiling, so the installed app includes current source changes. Run local
source checks against those links from the SDK root.

The development links include Practice's `assets`, `gltf` and `three` modules
for loading and rendering its VRM figures in both Practice and Breeze. They also
include the shared Lists package. Scanning belongs to the standalone Printer
app. Breeze does not need the Android camera permission or OCR model.

ARM64 builds optimize normal input and animation execution. The SDK retains a
ThinLTO cache outside the checkout for repeat links, separately for each project
and ABI; entries are
bounded to 512 MiB and expire after a week without use.

```sh
sh ../../waozi/breeze/android/current-tree.sh
PATH="$PWD/node_modules/.bin:$PATH" python3 tools/check-installed-types.py ../../waozi/breeze/tsconfig.json
./node_modules/.bin/tsc -p ../../waozi/breeze/tsconfig.web.json
./ziran check ../../waozi/breeze/app.tsx
```

The browser device provider has its own type check so browser globals stay
out of the portable React Native components.

## Shared application packages

Breeze imports shared launcher entries as `waozi/apps/artwork`,
`waozi/apps/launcher` and `waozi/apps/catalog`. Add public entries to the
owning app's `zx-package.json`, then pin its committed revision in Breeze's
`[dependencies]` and declare the repository in `[sources]` in `ziran.toml`.
Run `../../ziran/ziran/ziran update` from Breeze and commit the generated
`ziran.lock`. Ziran installs the committed files and verifies their hashes;
release source packaging includes every app declared in that lock.

For development, `../../ziran/ziran/ziran link waozi/apps ../apps` selects live
source without replacing the committed pin. Cross-repository relative imports
must not be used in app source.

## GitHub releases

For an approved release, add `## [X.Y.Z] - YYYY-MM-DD` under `## [Unreleased]`
in `CHANGELOG.md` and move the finished entries under the new date. On Omega run
`./release/update-version.sh --check-host` before pushing `master`. This checks
the pinned SDK, Android verification tools and release timer before changing the
version files. Run `python3 -B release/check-host.py` to check the host alone.
The check compares the local compiler and other toolchain checkouts with the
SDK's recorded revisions, including nested frontends. It reports mismatches
and tracked edits without changing any checkout. Website and coverage work
does not affect this check.
Keep work in progress under `Unreleased`. A new dated
version starts the release automatically. Edits to notes for the current version
and undated entries do not publish another APK.

The Breeze release timer mirrors the pushed changelog to GitHub. The
`release.yml` workflow checks out the pinned Ziran SDK and compiles all seven
APKs, the Play AAB, both architectures of AppImage, Flatpak, RPM, Snap and DEB,
the web app, Chrome and Firefox packages and the ZX01 image. The Windows job
packages the compiled app and its assets locally with a WebView2 host. Windows
requires the WebView2 runtime. The catalog job verifies the file list and writes
`appcast.json` and the SHA-256 manifest.

The Linux jobs cache OpenSSL and curl separately for each architecture and
compiler. Changes to the build recipe or toolchain invalidate the cache. The
job verifies the installed files and links before loading the libraries. Its
summary reports whether they were built or restored and how long that took.
The DEB and AppImage still start on a bare system for each release.

The timer checks the successful build revision and artifact digests, records
the Android release digests in `android/*.sha256` and runs F-Droid locally.
After rechecking the candidate it pushes the version tag. The mirrored tag
triggers `publish.yml`, which verifies every file against the approved catalog
before publishing the GitHub draft. Retrying reuses matching attachments.
Platform packages are published on GitHub only; Gitea keeps the source, tags
and ZX packages.

Only pushes to `master` that change `android/version.properties` start an
automatic release build. Ordinary commits and generated receipts do not run
GitHub checks. Keep the candidate at the tip of `master` until its receipt
lands. If a fix moves the tip, explicitly request verification of the corrected
candidate with `gh workflow run release.yml -R waozixyz/breeze --ref master`.
The timer requires a successful build of the exact revision it signs.

Releases and manual web checks run the backup
suite against the packaged web ZIP in Firefox. This includes interrupted imports,
photos, music and repeat imports for each app. To run the same test locally with
Playwright’s Firefox installed, set `PLAYWRIGHT_BROWSERS_PATH` to its cache
and run `bash release/check-web.sh build/inbe-web.zip`.

Let the version push build the release once. For a separate packaging experiment
between releases, run
`gh workflow run release.yml -R waozixyz/breeze --ref master -f rehearsal=true`.
It signs with a key made in the job and leaves nothing that publishing accepts.

Store submission is separate. Only run **Publish Inner Breeze to stores**
for an explicitly requested destination after checking the public release.

## Website

`site/` holds the pages of [innerbreeze.org](https://innerbreeze.org).
`site/index.html` is the landing page, `site/css/` its styles and
`site/static/` its public assets and supporting pages. To prepare a website-only
update, use the verified production Pages snapshot as the first argument and
a new directory outside the checkout as the second. The script compares the latest stable GitHub release
with `release/assets.sha256` and verifies each direct download. Pass
`--web PATH/TO/inbe-web.zip` to deploy that release’s browser app as well.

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
app=../../waozi/breeze
sh "$app/android/current-tree.sh"
unset ZIRAN_WEB_ASSETS
python3 ../../waozi/practice/figure/pack-models.py "$app/assets/figure" "$STAGING_DIR/web/assets/figure"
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

## Guest catalog tooling

Downloaded guests install from a publisher-signed catalog. The publisher key
lives outside version control at `~/.config/breeze/guests/`. Build and sign a
release directory from the repository root:

```sh
python3 release/guests.py build --ziran "$PWD/../../ziran/ziran/ziran" \
    --out /tmp/guests-release --url-base https://innerbreeze.org/guests/
```

The build compiles `guest/pacer.tsx` to a ZX01 image, writes `catalog.json`
(compact ASCII, exact schema) and `catalog.sig` (the raw 2,420-byte ML-DSA-44
signature in hexadecimal, no trailing newline). The catalog `file` field is a
plain basename; hosts resolve image URLs against the catalog URL's directory,
and `--url-base` only reports the publication location. Verify a directory
before publishing:

```sh
python3 release/guests.py verify --ziran "$PWD/../../ziran/ziran/ziran" \
    --dir /tmp/guests-release
```

Hosts pin the raw publisher public key in `src/guests/trusted.ts`. Changing
`BREEZE_GUEST_CATALOG_URL` for development or tests only changes where the app
fetches the signed files. On Linux, set the variable when starting the app.
On Android, only the Moto verification APK accepts a guest catalog URL.
Regular development installs, including wireless Pixel updates, omit both
the Guests tile and the catalog URL. The package scanner checks this.

For local Android testing, serve only the verified catalog directory on
`127.0.0.1`, map the selected phone's port with `adb -s "$ANDROID_SERIAL"
reverse tcp:18417 tcp:18417`, and build from the Breeze root.

```sh
ANDROID_SERIAL=ZE2223BQZT ZIRAN_ANDROID_SIGNING=debug \
  ZIRAN_ANDROID_PACKAGE=xyz.waozi.inbe.verification \
  BREEZE_GUEST_CATALOG_URL=http://127.0.0.1:18417/catalog.json \
  sh android/build.sh build
```

Guest Apps are available only in debug builds. On Linux, start Breeze with
`BREEZE_GUEST_DEBUG=1` (the explicit `BREEZE_GUEST_AUTOPEN=1` test also enables
the page). Use `BREEZE_GUEST_DEBUG=1` in place of the URL to test the
standard catalog in the Moto verification APK.

Open Apps → Guests in a debug build and install Breeze Pacer. Check that Complete round updates
the count and that Close followed by Open preserves it. Remove the test port
mapping with `adb -s "$ANDROID_SERIAL" reverse --remove tcp:18417` when done.
Guest diagnostics show elapsed milliseconds from the start of an open.
`mountedMs` records the host layout tick. Use Android frame statistics and
SurfaceFlinger timestamps to measure actual presentation.
