#!/bin/sh
# Development builds embed the current sibling apps and portable UI modules.
# A published chart or icon image can still contain retired native UI bindings.
set -eu
sdk=$(CDPATH= cd -- "$(dirname -- "$0")/../../../ziran/ziran" && pwd)

link_source() {
    (
        cd "$sdk/../../waozi/$1"
        source_dir=$(cd "$sdk/$3" && pwd -P)
        # An unchanged link already points at live source. Avoid taking the
        # package writer lock while another target compiles the same tree.
        # The compiler normally writes paths relative to the app directory.
        # Check both spellings in the local manifest and resolved sources.
        relative=$(realpath --relative-to=. "$source_dir")
        if [ -f ziran.local.toml ] && [ -f ziran.lock ] &&
           grep -Fxq -e "\"$2\" = \"$source_dir\"" -e "\"$2\" = \"$relative\"" ziran.local.toml &&
           grep -Fq -e "\"$2\":\"$source_dir\"" -e "\"$2\":\"$relative\"" ziran.lock &&
           grep -Fq "\"$2\":{" ziran.lock; then
            exit 0
        fi
        "$sdk/ziran" link "$2" "$source_dir"
    )
}

for app in apps habits diary practice entity lumi lists routines grants; do
    link_source breeze "waozi/$app" "../../waozi/$app"
done
# Resolve the shell and its embedded apps against the same SDK sources.
# Mixing a locked time module with a linked time module defines its exports twice.
modules=$(python3 - "$sdk/../../waozi/breeze/ziran.toml" <<'PYMODULES'
import sys, tomllib
with open(sys.argv[1], "rb") as manifest:
    for name in tomllib.load(manifest)["dependencies"]:
        if name.startswith("ziran/"):
            print(name.removeprefix("ziran/"))
PYMODULES
)
for module in $modules; do
    link_source breeze "ziran/$module" "modules/$module"
done
for app in habits diary practice entity; do
    link_source "$app" ziran/icons modules/icons
    link_source "$app" ziran/ui modules/ui
done
link_source lumi ziran/files modules/files
link_source lumi ziran/audio modules/audio
link_source lumi ziran/http modules/http
link_source habits ziran/app modules/app
link_source habits ziran/mui modules/mui
link_source habits ziran/mesh modules/mesh
link_source habits ziran/charts modules/charts
link_source habits ziran/scroll modules/scroll
link_source habits waozi/entity ../../waozi/entity
link_source diary ziran/text modules/text
link_source diary ziran/mesh modules/mesh
link_source practice waozi/grants ../../waozi/grants
link_source practice waozi/entity ../../waozi/entity
link_source practice ziran/mesh modules/mesh
link_source practice ziran/mui modules/mui
link_source practice ziran/scroll modules/scroll
for module in assets audio charts files gltf three zip; do
    link_source practice "ziran/$module" "modules/$module"
done
