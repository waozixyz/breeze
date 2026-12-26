#!/bin/sh
# Installed beside the native executable and its packaged assets.
set -eu
app=$(CDPATH= cd -- "$(dirname -- "$(readlink -f -- "$0")")" && pwd)
unset ZIRAN_INSTALLED_APP
export ZIRAN_ASSETS_BESIDE_EXECUTABLE=1
export LD_LIBRARY_PATH="$app/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec "$app/breeze" "$@"
