#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bin=${1:-"$root/build/packages/ziran/build/bin"}
work=${SETTINGS_CACHE_TEST_BUILD_DIR:-"$root/build/settings-cache-test"}
source=$root/tests/settings_cache_behavior.zi
include=${ZIRAN_INCLUDE:-"$root/build/packages/ziran/include"}
package_paths=$(sh "$root/scripts/package-paths.sh" "$root/build/packages")

compile_fixture() (
    tool=$1
    module_root=$2
    app_path=$3
    paths=$4
    shift 4
    # package-paths.sh prints one argument per line, including paths with spaces.
    IFS='
'
    set -f
    "$bin/$tool" --root "$module_root" --module-path "$app_path" $paths \
        --module-path "$root/build/packages/ziran/std" "$@"
)

# The compiler only writes current modules, so remove files under old names
# before compiling and linking every generated file in the fixture.
rm -rf "$work/ir" "$work/source/c" "$work/saved/c" "$work/store/c"
mkdir -p "$work/ir"
compile_fixture zi2zir "$root/tests" "$root/src" "$package_paths" -o "$work/ir" "$source"

for input in source saved; do
    if [ "$input" = source ]; then
        file=$source
        module_root=$root/tests
        app_path=$root/src
        test_paths=$package_paths
    else
        file=$work/ir/settings_cache_behavior.zir
        module_root=$work/ir
        app_path=$work/ir
        # Resolve the saved modules from the IR, including the Practices import.
        test_paths=
    fi
    output=$work/$input
    mkdir -p "$output/c"
    compile_fixture zi2zx "$module_root" "$app_path" "$test_paths" \
        --entry settings_cache_behavior:Answer \
        -o "$output/settings.zx" "$file"
    [ "$(env -u DISPLAY -u WAYLAND_DISPLAY "$bin/zi2zx" run "$output/settings.zx")" = 42 ]

    compile_fixture zi2c "$module_root" "$app_path" "$test_paths" --no-main -o "$output/c" "$file"
    cat > "$output/c/main.c" <<'C'
#include "settings_cache_behavior.h"
int main(void) { return Answer() == 42 ? 0 : 1; }
C
    "${CC:-cc}" -std=c11 -DZIRAN_BOUNDS_CHECK \
        -I"$include" -I"$output/c" "$output/c"/*.c -o "$output/c/test"
    env -u DISPLAY -u WAYLAND_DISPLAY "$output/c/test"

    [ "${ZIRAN_TEST_GO:-0}" = 1 ] || continue
    rm -rf "$output/go"
    mkdir -p "$output/go"
    compile_fixture zi2go "$module_root" "$app_path" "$test_paths" --no-main -o "$output/go" "$file"
    cat > "$output/go/settings_cache_behavior_test.go" <<'GO'
package ziran
import "testing"
func TestSettingsCache(t *testing.T) {
    if got := SettingsCacheBehavior_Answer(); got != 42 {
        t.Fatalf("settings cache: got %d, want 42", got)
    }
}
GO
    GO111MODULE=off go test "$output/go"/*.go
done

cmp "$work/source/settings.zx" "$work/saved/settings.zx"
mkdir -p "$work/source/c/app"
cp "$work/source/c/settings_cache.h" "$work/source/c/app/settings_cache.h"
cp "$work/source/c/settings_key.h" "$work/source/c/app/settings_key.h"
mkdir -p "$work/store/c"
compile_fixture zi2c "$root/tests" "$root/src" "$package_paths" --no-main \
    -o "$work/store/c" "$root/tests/settings_store_link_behavior.zi"
mkdir -p "$work/store/c/app"
cp "$work/store/c/settings_key.h" "$work/store/c/app/settings_key.h"
"${CC:-cc}" -std=c11 -DZIRAN_BOUNDS_CHECK \
    -ffunction-sections -fdata-sections -Wl,--gc-sections \
    -I"$include" -I"$work/store/c" \
    "$root/tests/settings_cache_host_test.c" \
    "$work/store/c"/*.c -o "$work/host-test"
env -u DISPLAY -u WAYLAND_DISPLAY "$work/host-test"
"${CC:-cc}" -std=c11 -DZIRAN_BOUNDS_CHECK \
    -ffunction-sections -fdata-sections -Wl,--gc-sections \
    -I"$include" -I"$work/store/c" \
    "$root/tests/settings_key_host_test.c" \
    "$work/store/c"/*.c -o "$work/key-host-test"
env -u DISPLAY -u WAYLAND_DISPLAY "$work/key-host-test"
"${CC:-cc}" -std=c11 -DZIRAN_BOUNDS_CHECK \
    -ffunction-sections -fdata-sections -Wl,--gc-sections \
    -I"$include" -I"$work/store/c" -I"$root/src/app" \
    -I"$root/src/storage" \
    "$root/tests/settings_store_link_test.c" \
    "$work/store/c"/*.c -o "$work/store/test"
env -u DISPLAY -u WAYLAND_DISPLAY "$work/store/test"
echo "settings cache and store Ziran tests passed"
