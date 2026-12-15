#!/bin/sh
# Development builds embed the current sibling apps and portable UI modules.
# A published chart or icon image can still contain retired native UI bindings.
set -eu
sdk=$(CDPATH= cd -- "$(dirname -- "$0")/../../../.." && pwd)

link_source() {
    (
        cd "$sdk/apps/waozi/$1"
        # An unchanged link already points at live source. Avoid taking the
        # package writer lock while another target compiles the same tree.
        if [ -f ziran.local.toml ] && [ -f ziran.lock ] &&
           grep -Fxq "\"$2\" = \"$sdk/$3\"" ziran.local.toml &&
           grep -Fq "\"$2\":{" ziran.lock; then
            exit 0
        fi
        "$sdk/ziran" link "$2" "$sdk/$3"
    )
}

for app in habits diary practice entity lumi; do
    link_source breeze "waozi/$app" "apps/waozi/$app"
done
for module in app assets audio files http gltf scroll ui zip mesh mui charts icons text three tray; do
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
link_source habits waozi/entity apps/waozi/entity
link_source diary ziran/text modules/text
link_source diary ziran/mesh modules/mesh
link_source practice waozi/grants apps/waozi/grants
link_source practice waozi/entity apps/waozi/entity
link_source practice ziran/mesh modules/mesh
link_source practice ziran/mui modules/mui
link_source practice ziran/scroll modules/scroll
for module in assets audio charts files gltf three zip; do
    link_source practice "ziran/$module" "modules/$module"
done
