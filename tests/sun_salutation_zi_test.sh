#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bin=${1:-"$root/build/packages/ziran/build/bin"}
work=${SUN_SALUTATION_TEST_BUILD_DIR:-"$root/build/sun-salutation-test"}
source=$root/tests/sun_salutation_behavior.zi
include=${ZIRAN_INCLUDE:-"$root/build/packages/ziran/include"}

mkdir -p "$work/ir"
"$bin/zi2zir" --root "$root/tests" --module-path "$root/src" $(sh "$root/scripts/package-paths.sh") \
    -o "$work/ir" "$source"

for input in source saved; do
    if [ "$input" = source ]; then
        file=$source
        module_root=$root/tests
        module_path=$root/src
    else
        file=$work/ir/sun_salutation_behavior.zir
        module_root=$work/ir
        module_path=$work/ir
    fi
    output=$work/$input
    rm -rf "$output/c"
    mkdir -p "$output/c"

    "$bin/zi2zx" --root "$module_root" \
        --module-path "$module_path" $(sh "$root/scripts/package-paths.sh") \
        --entry sun_salutation_behavior:Answer \
        -o "$output/sun_salutation.zx" "$file"
    [ "$("$bin/zi2zx" run "$output/sun_salutation.zx")" = 42 ]

    "$bin/zi2c" --prune-stale --no-main --root "$module_root" \
        --module-path "$module_path" $(sh "$root/scripts/package-paths.sh") -o "$output/c" "$file"
    cat > "$output/c/main.c" <<'C'
#include "sun_salutation_behavior.h"
int main(void) { return Answer() == 42 ? 0 : 1; }
C
    "${CC:-cc}" -std=c11 -I"$include" -I"$output/c" \
        "$output/c/practices__sun_salutation_rules.c" \
        "$output/c/sun_salutation_behavior.c" \
        "$output/c/main.c" -o "$output/c/test"
    env -u DISPLAY -u WAYLAND_DISPLAY "$output/c/test"

    [ "${ZIRAN_TEST_GO:-0}" = 1 ] || continue
    rm -rf "$output/go"
    mkdir -p "$output/go"
    "$bin/zi2go" --no-main --root "$module_root" \
        --module-path "$module_path" $(sh "$root/scripts/package-paths.sh") -o "$output/go" "$file"
    cat > "$output/go/sun_salutation_behavior_test.go" <<'GO'
package ziran
import "testing"
func TestSunSalutation(t *testing.T) {
    if got := SunSalutationBehavior_Answer(); got != 42 {
        t.Fatalf("sun salutation: got %d, want 42", got)
    }
}
GO
    GO111MODULE=off go test "$output/go"/*.go
done

cmp "$work/source/sun_salutation.zx" "$work/saved/sun_salutation.zx"
echo "sun salutation Ziran test passed"
