#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bin=${1:-"$root/build/packages/ziran/build/bin"}
work=$(mktemp -d "$root/build/patterns-rules-test.XXXXXX")
trap 'rm -rf "$work"' EXIT HUP INT TERM
source=$root/tests/patterns_rules_behavior.zi

"$bin/zi2zir" --check-only --root "$root/tests" \
    --module-path "$root/src" $(sh "$root/scripts/package-paths.sh") "$source"
"$bin/zi2zx" --root "$root/tests" \
    --module-path "$root/src" $(sh "$root/scripts/package-paths.sh") \
    --entry patterns_rules_behavior:Answer \
    -o "$work/patterns.zx" "$source"
test "$("$bin/zi2zx" run "$work/patterns.zx")" = 42
"$bin/zi2c" --prune-stale --no-main --root "$root/tests" \
    --module-path "$root/src" $(sh "$root/scripts/package-paths.sh") -o "$work/c" "$source"
cat > "$work/c/main.c" <<'C'
#include "patterns_rules_behavior.h"
int main(void) { return Answer() == 42 ? 0 : 1; }
C
"${CC:-cc}" -std=c11 -I"$root/build/packages/ziran/include" \
    -I"$work/c" "$work/c"/*.c -o "$work/test"
env -u DISPLAY -u WAYLAND_DISPLAY "$work/test"
echo "Patterns preset Ziran test passed"
