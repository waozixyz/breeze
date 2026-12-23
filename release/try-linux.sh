#!/bin/bash
# Start the .deb and the AppImage on a bare Ubuntu 24.04 and photograph them:
# try-linux.sh FOLDER, inside a container of its own.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
cd "$1"
mkdir -p screens
apt-get update -qq
# Only what the package itself asks for, and a display.
apt-get install -y -qq --no-install-recommends ./inbe_*_"$(dpkg --print-architecture)".deb xvfb xauth imagemagick libgl1-mesa-dri > /dev/null
export APPIMAGE_EXTRACT_AND_RUN=1 LIBGL_ALWAYS_SOFTWARE=1 HOME=/tmp/home
image=$PWD/inbe-linux-$(uname -m).AppImage
chmod +x "$image"

try() { # name, program
    rm -rf "$HOME"
    mkdir -p "$HOME"
    xvfb-run -a -s '-screen 0 1100x800x24' sh -ec '
        "$1" & app=$!
        sleep 25
        kill -0 "$app" || { echo "$1 ended" >&2; exit 1; }
        import -window root "$2"
        kill "$app"' sh "$2" "screens/$1.png"
    # A window that never drew has a handful of colours.
    colours=$(identify -format %k "screens/$1.png")
    echo "$1 shows $colours colours"
    test "$colours" -gt 1000
}
try deb inbe
apt-get remove -y -qq inbe > /dev/null
try appimage "$image"
