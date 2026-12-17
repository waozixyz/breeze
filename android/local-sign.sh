#!/bin/sh
# Explicit local installs retain a private signing identity across updates.
set -eu
umask 077
cd "$(dirname "$0")/.."
keys=${BREEZE_ANDROID_LOCAL_KEYS:-${XDG_CONFIG_HOME:-$HOME/.config}/breeze/android}
mkdir -p "$keys"
keystore=$keys/breeze-inbe-local-release.p12
password=$keys/breeze-inbe-local-release.password
if [ ! -e "$keystore" ] && [ ! -e "$password" ]; then
    python3 -c 'import secrets; print(secrets.token_urlsafe(32))' > "$password"
    export BREEZE_LOCAL_PASSWORD=$(cat "$password")
    keytool -genkeypair -keystore "$keystore" -storetype PKCS12 \
        -alias breeze-local -keyalg RSA -keysize 3072 -validity 10000 \
        -dname 'CN=Inner Breeze Local' -storepass:env BREEZE_LOCAL_PASSWORD \
        -keypass:env BREEZE_LOCAL_PASSWORD
fi
test -s "$keystore" && test -s "$password"
export BREEZE_LOCAL_PASSWORD=$(cat "$password")
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}/build-tools/36.0.0
mkdir -p build
"$sdk/apksigner" sign --ks "$keystore" --ks-key-alias breeze-local \
    --ks-pass env:BREEZE_LOCAL_PASSWORD --key-pass env:BREEZE_LOCAL_PASSWORD \
    --v4-signing-enabled false --out build/breeze-local.apk build/breeze-local-unsigned.apk
unset BREEZE_LOCAL_PASSWORD
"$sdk/apksigner" verify --verbose --print-certs build/breeze-local.apk
"$sdk/zipalign" -c -P 16 4 build/breeze-local.apk
