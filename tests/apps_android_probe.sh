#!/bin/sh
# Headless Moto app-UID verification; never opens an activity or user profile.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
sdk=${ANDROID_SDK_ROOT:-/home/wao/Android/Sdk}
host=${APPS_ANDROID_HOST:-wao@thinkpad.local}
serial=ZE2223BQZT
probe_id=p$(date +%s)$$
package=xyz.waozi.inbe.cellprobe.$probe_id
work=$root/build/apps-platform-probe
tools=$sdk/build-tools/36.0.0
device_transfer=/data/local/tmp/inbe-cell-probe-$probe_id
mkdir -p "$work"
cat > "$work/AndroidManifest.xml" <<XML
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="$package">
    <uses-sdk android:minSdkVersion="21" android:targetSdkVersion="28" />
    <application android:debuggable="true" android:hasCode="false" android:label="Inner Breeze module probe" />
</manifest>
XML
"$tools/aapt2" link --manifest "$work/AndroidManifest.xml" \
    -I "$sdk/platforms/android-36/android.jar" -o "$work/probe-unsigned.apk"
if [ ! -f "$work/probe.p12" ]; then
    keytool -genkeypair -keystore "$work/probe.p12" -storetype PKCS12 \
        -storepass public-test-only -keypass public-test-only -alias probe \
        -dname 'CN=Inner Breeze disposable module probe' -keyalg RSA -validity 365
fi
"$tools/apksigner" sign --ks "$work/probe.p12" --ks-key-alias probe \
    --ks-pass pass:public-test-only --key-pass pass:public-test-only \
    --out "$work/probe.apk" "$work/probe-unsigned.apk"
phone_host() {
    if [ "$host" = local ]; then
        timeout 180 sh -c "$1"
    else
        timeout 180 ssh -o BatchMode=yes -o ConnectTimeout=10 "$host" "$1"
    fi
}
phone_host "adb -s $serial get-state"
existing=$(phone_host "adb -s $serial shell pm list packages $package")
if [ -n "$existing" ]; then
    echo "Probe package already exists; preserving it" >&2
    exit 1
fi
if [ "$host" = local ]; then
    probe_apk=$work/probe.apk
    probe_binary=$work/android-armv7
    base_bundle=$root/build/inbe.zx
    full_bundle=$root/build/inbe-full.zx
else
    remote=/tmp/inbe-cell-probe-$probe_id
    probe_apk=$remote/probe.apk
    probe_binary=$remote/android-armv7
    base_bundle=$remote/inbe.zx
    full_bundle=$remote/inbe-full.zx
fi
installed=0
cleanup() {
    if [ "$installed" = 1 ]; then
        phone_host "timeout 30 adb -s $serial uninstall $package" || true
    fi
    phone_host "timeout 30 adb -s $serial shell rm -rf $device_transfer" || true
    if [ "$host" != local ]; then
        phone_host "rm -rf $remote" || true
    fi
}
trap cleanup EXIT HUP INT TERM
if [ "$host" != local ]; then
    phone_host "mkdir -p $remote"
    timeout 180 scp -q -o ConnectTimeout=10 "$work/probe.apk" "$work/android-armv7" build/inbe.zx build/inbe-full.zx "$host:$remote/"
fi
installed=1
phone_host "adb -s $serial install --no-streaming -t '$probe_apk'"
phone_host "adb -s $serial shell run-as $package mkdir -p files/probe"
phone_host "adb -s $serial shell mkdir -p $device_transfer"
phone_host "adb -s $serial push '$probe_binary' $device_transfer/host-probe"
phone_host "adb -s $serial push '$base_bundle' $device_transfer/inbe.zx"
phone_host "adb -s $serial push '$full_bundle' $device_transfer/inbe-full.zx"
phone_host "adb -s $serial shell run-as $package cp $device_transfer/host-probe files/probe/host-probe"
phone_host "adb -s $serial shell run-as $package cp $device_transfer/inbe.zx files/probe/inbe.zx"
phone_host "adb -s $serial shell run-as $package cp $device_transfer/inbe-full.zx files/probe/inbe-full.zx"
expected=$(sha256sum build/inbe.zx | cut -d ' ' -f 1)
actual=$(phone_host "adb -s $serial shell run-as $package sha256sum files/probe/inbe.zx" | tr -d '\r' | cut -d ' ' -f 1)
if [ "$actual" != "$expected" ]; then
    echo "Transferred root bundle hash differs from the built package" >&2
    exit 1
fi
echo "App-private root package transfer matches SHA-256 $expected"
phone_host "adb -s $serial shell \"run-as $package sh -c 'chmod 700 files/probe/host-probe; cd files/probe; unset TMPDIR; id; APP_DATA_ROOT=./profile ./host-probe inbe.zx inbe-full.zx'\""
echo 'Headless Android app-UID catalogs, package reload, root/nested loader and feature execution passed'
