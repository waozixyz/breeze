#!/bin/bash
set -euo pipefail
umask 077
. android/version.properties
sdk=${ANDROID_SDK_ROOT:-$ANDROID_HOME}/build-tools/36.0.0
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
if [ "${1:-}" = rehearsal ]; then
    # Checks the packages without the real key. Nobody can install them as an update.
    export KEY_ALIAS=rehearsal KEYSTORE_PASSWORD=rehearsal KEY_PASSWORD=rehearsal
    keytool -genkeypair -keystore "$dir/keystore" -storepass:env KEYSTORE_PASSWORD -alias "$KEY_ALIAS" \
        -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Inner Breeze rehearsal'
    digest=$(keytool -exportcert -keystore "$dir/keystore" -storepass:env KEYSTORE_PASSWORD -alias "$KEY_ALIAS" | sha256sum | cut -d' ' -f1)
else
    digest=47648dc7665db12a97c3077a4892ce29072c756bb31b5c331b8924493c888475
    printf '%s' "${KEYSTORE_BASE64:?}" | base64 -d > "$dir/keystore"
    unset KEYSTORE_BASE64
fi
mkdir -p build/signed
for suffix in '' -fdroid -gplay -arm64-v8a -armeabi-v7a -x86 -x86_64; do
    name="inbe-$versionName$suffix"
    apk="build/signed/$name.apk"
    "$sdk/apksigner" sign --ks "$dir/keystore" --ks-key-alias "${KEY_ALIAS:?}" \
        --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEY_PASSWORD --v4-signing-enabled false \
        --out "$apk" "build/$name-unsigned.apk"
    "$sdk/apksigner" verify --verbose --print-certs "$apk" > "$dir/signer"
    grep -Fx "Signer #1 certificate SHA-256 digest: $digest" "$dir/signer"
    grep -Fx 'Number of signers: 1' "$dir/signer"
    "$sdk/zipalign" -c -P 16 4 "$apk"
    "$sdk/aapt" dump badging "$apk" > "$dir/package"
    grep -F "package: name='xyz.waozi.inbe' versionCode='$versionCode' versionName='$versionName'" "$dir/package"
    grep -Fx "application-label:'Inner Breeze'" "$dir/package"
    if ! grep -q '^application-icon-.*:.*res/' "$dir/package"; then
        echo "Missing launcher artwork in $name" >&2
        exit 1
    fi
    case "$suffix" in
        ''|-fdroid|-gplay) expected=$'arm64-v8a\narmeabi-v7a' ;;
        *) expected=${suffix#-} ;;
    esac
    test "$(unzip -Z1 "$apk" | awk -F/ '/^lib\/[^/]+\/libziran.so$/ {print $2}' | LC_ALL=C sort)" = "$expected"
    unzip -tq "$apk" assets/app.zx classes.dex
    if grep -Fq 'android.permission.QUERY_ALL_PACKAGES' "$dir/package"; then
        echo "Unexpected unrestricted package visibility in $name" >&2
        exit 1
    fi
    sha256sum "$apk"
done

bundle="build/signed/inbe-$versionName-gplay.aab"
jarsigner -keystore "$dir/keystore" -storepass:env KEYSTORE_PASSWORD -keypass:env KEY_PASSWORD \
    -signedjar "$bundle" "build/inbe-$versionName-gplay-unsigned.aab" "$KEY_ALIAS"
jarsigner -verify "$bundle" > "$dir/verification"
grep -Fx 'jar verified.' "$dir/verification"
keytool -printcert -jarfile "$bundle" > "$dir/certificate"
grep 'SHA256:' "$dir/certificate" | tr -d ':' | grep -iF "$digest"
sha256sum "$bundle"
