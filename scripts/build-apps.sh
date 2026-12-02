#!/bin/sh
# Each app is compiled independently and included for offline use.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
# Asset preparation replaces shared directories. Keep simultaneous native,
# package and test builds from removing resources another bundle is reading.
mkdir -p build
exec 9>build/apps-build.lock
flock 9
ziran=${1:-build/packages/ziran/build/bin/ziran}
# Package flags select the same development or locked graph as Make.
bundle() {
    # shellcheck disable=SC2086
    "$ziran" bundle --project --offline ${PACKAGE_FLAGS:-} "$@"
}
controller=${3:-build/apps-ui/apps.zx}
output=${2:-build/apps}
python3 scripts/check-package-versions.py --check-pinned-habits
python3 tests/font_glyph_coverage_test.py
python3 tests/locale_translated_test.py
python3 tests/locale_used_keys_test.py
python3 scripts/generate-package-versions.py
python3 scripts/animation_inventory.py --check
python3 scripts/prepare-package-assets.py --apps-controller "$controller"
if [ ! -s "$controller" ]; then
    echo 'Root Apps requires the reviewed Apps controller bundle; run make apps' >&2
    exit 1
fi
python3 scripts/release_notes.py CHANGELOG.md build/package-assets/inbe/assets/app/release-notes.json
# Bundles are embedded by directory, so staging starts empty: a renamed or
# removed bundle, or one in an older format, must not ride along.
mkdir -p "$output"
rm -f "$output"/*.zx "$output"/*.zib
rm -rf build/bundled-apps build/entity
mkdir -p build/bundled-apps
entity_dir=$(readlink -f "$root/build/packages/entity")
habits_dir=$(readlink -f "$root/build/packages/habits")
mkdir -p build/entity
bundle --root . --define KRYON_HOSTED_UI \
    --entry entity__entity_ui:main -o build/entity/entity.zx "$entity_dir/src/entity_ui.tsx"
# Entity's images are supplied once by the root package below. Its hosted
# child uses those same asset paths; embedding a second copy bloats every APK.
for feature in lists habits practices diary lumi leaderboard; do
    source=$feature
    if [ "$feature" = practices ]; then source=practice; fi
    entry="$source:Main"
    source_file="apps/$source/src/native/$source.zi"
    if [ "$feature" = habits ]; then
        source_file="$habits_dir/src/embedded.ts"
        entry=habits__embedded:main
    fi
    if [ "$feature" = practices ]; then
        source_file=apps/practice/src/main.zi
        entry=main:main
    fi
    extra_assets=
    if [ "$feature" = diary ]; then extra_assets="--asset-dir locales=build/package-assets/diary/locales"; fi
    if [ "$feature" = habits ]; then extra_assets="--asset-dir assets/habits/rewards=build/packages/habits/assets/habits/rewards"; fi
    # shellcheck disable=SC2086
    bundle --root . $extra_assets \
        --define KRYON_HOSTED_UI \
        --asset-dir "assets=build/package-assets/$feature/assets" \
        --entry "$entry" -o "$output/$feature.zx" \
        "$source_file"
done
# Keep the historical shipped set and add complete packages below 1 decimal MB.
# Optional apps remain outside cells/ and never change saved app selections.
python3 scripts/small_app_bundling.py --bundles "$output"
# The package folder keeps its historical name cells/ for released hosts.
# shellcheck disable=SC2086
bundle --root . \
    --define KRYON_HOSTED_UI --entry inbe:Main \
    --asset-dir "assets=build/package-assets/inbe/assets" \
    --asset-dir "styles=build/package-assets/inbe/styles" \
    --asset-dir "themes=build/package-assets/inbe/themes" \
    --asset-dir "locales=build/package-assets/inbe/locales" \
    --asset-dir "icons=build/package-assets/inbe/icons" \
    --asset-dir "assets/entity=$entity_dir/assets/entity" --asset-dir "assets/entity/bundles=build/entity" \
    --asset-dir "cells=build/bundled-apps" -o build/inbe.zx apps/inbe/src/native/inbe.zi
# shellcheck disable=SC2086
bundle --root . \
    --define KRYON_HOSTED_UI --entry inbe:Main \
    --asset-dir "assets=build/package-assets/inbe/assets" \
    --asset-dir "styles=build/package-assets/inbe/styles" \
    --asset-dir "themes=build/package-assets/inbe/themes" \
    --asset-dir "locales=build/package-assets/inbe/locales" \
    --asset-dir "icons=build/package-assets/inbe/icons" \
    --asset-dir "assets/entity=$entity_dir/assets/entity" --asset-dir "assets/entity/bundles=build/entity" \
    --asset-dir "cells=$output" -o build/inbe-full.zx apps/inbe/src/native/inbe.zi

# Successful, byte-identical root bundles must also satisfy Make's timestamp
# checks. The app bundles above are created fresh in their staging directory.
test -s build/inbe.zx && test -s build/inbe-full.zx || exit 1
touch build/inbe.zx build/inbe-full.zx
