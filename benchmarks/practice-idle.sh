#!/bin/sh
# Sample the real window without adding a test frame callback to the application.
set -eu
cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS
export HARMONY_DESKTOP_RECOVERY=0
audio=no
profiles="normal reduced"
for option do
    case "$option" in
        --audio) audio=yes ;;
        --repeat) profiles="normal reduced normal reduced" ;;
        --locked)
            if [ -e ziran.local.toml ]; then
                echo 'Disable ziran.local.toml before measuring locked packages.' >&2
                exit 1
            fi
            sha256sum ziran.lock
            ;;
        *) echo "Unknown option $option" >&2; exit 2 ;;
    esac
done
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
../../ziran/ziran/ziran build app.tsx --target native -o "$work/breeze"
sha256sum "$work/breeze"
if [ "$audio" = yes ]; then
    sh tests/hidden-audio.sh "$work/breeze"
fi
export XDG_SESSION_TYPE=x11
for motion in $profiles; do
    HOME=$(mktemp -d "$work/$motion-XXXXXX")
    export HOME
    export XDG_DATA_HOME="$HOME" XDG_CONFIG_HOME="$HOME" XDG_CACHE_HOME="$HOME"
    export XDG_RUNTIME_DIR="$HOME" ZX_NAMESPACE_ROOT="$HOME"
    mkdir -p "$HOME/ziran/breeze"
    printf '%s' '{"version":1,"step":3,"done":true}' > "$HOME/ziran/breeze/guide"
    if [ "$motion" = reduced ]; then
        for gtk in gtk-3.0 gtk-4.0; do
            mkdir "$HOME/$gtk"
            printf '[Settings]\ngtk-enable-animations=false\n' > "$HOME/$gtk/settings.ini"
        done
    fi
    xvfb-run -a -s '-screen 0 1280x900x24 -nolisten tcp' unshare -Urn \
        python3 benchmarks/practice-idle.py "$work/breeze" "$motion"
done
