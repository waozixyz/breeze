#!/bin/sh
set -eu
cd "$(dirname "$0")/../../../ziran/ziran"
app=../../waozi/breeze
mode=${1:-build}
signing=${ZIRAN_ANDROID_SIGNING:-unsigned}
case "$signing:$mode" in
    debug:build|debug:install|debug:run)
        package=${ZIRAN_ANDROID_PACKAGE:-xyz.waozi.inbe.debug}
        case "$package" in
            xyz.waozi.inbe.debug|xyz.waozi.inbe.gplay.debug|xyz.waozi.inbe.verification|xyz.waozi.inbx) ;;
            *) echo 'Choose the Breeze debug or private verification package' >&2; exit 1 ;;
        esac
        export ZIRAN_ANDROID_VERSION_CODE=${ZIRAN_ANDROID_VERSION_CODE:-6}
        export ZIRAN_ANDROID_VERSION_NAME=${ZIRAN_ANDROID_VERSION_NAME:-0.1.5}
        apk=breeze.apk
        # A benchmark must measure the resolved inputs without relinking the
        # workspace or changing the candidate lock just before compilation.
        if [ "$package" != xyz.waozi.inbx ]; then
            sh "$app/android/current-tree.sh"
        fi
        ;;
    unsigned:build|local:build)
        case "$signing" in
            local) package=xyz.waozi.inbe.local; apk=breeze-local-unsigned.apk ;;
            unsigned) package=xyz.waozi.inbe; apk=breeze-unsigned.apk ;;
        esac
        . "$app/android/version.properties"
        export ZIRAN_ANDROID_VERSION_CODE=${ZIRAN_ANDROID_VERSION_CODE:-$versionCode}
        export ZIRAN_ANDROID_VERSION_NAME=${ZIRAN_ANDROID_VERSION_NAME:-$versionName}
        case "$ZIRAN_ANDROID_VERSION_CODE" in
            ''|0*|*[!0-9]*) echo 'Expected a positive decimal version code' >&2; exit 1 ;;
        esac
        if [ "${#ZIRAN_ANDROID_VERSION_CODE}" -gt 10 ] ||
           ! [ "$ZIRAN_ANDROID_VERSION_CODE" -ge 202 ] ||
           ! [ "$ZIRAN_ANDROID_VERSION_CODE" -le 2100000000 ]; then
            echo 'Inner Breeze production candidates must use a code from 202 through 2100000000' >&2
            exit 1
        fi
        ;;
    *) echo 'Choose a debug build/install/run, local build or unsigned production build' >&2; exit 1 ;;
esac

# Debug signing is also used for owner installs. Only the dedicated Moto
# verification package can opt in to the downloadable guest catalog.
guest_test=0
if [ "${BREEZE_GUEST_DEBUG:-0}" = 1 ] || [ -n "${BREEZE_GUEST_CATALOG_URL:-}" ]; then
    if [ "$signing:$package:${ANDROID_SERIAL:-}" != debug:xyz.waozi.inbe.verification:ZE2223BQZT ]; then
        echo 'Guests require the Moto verification build' >&2
        exit 1
    fi
    guest_test=1
fi

# Keep the offline packs in the APK. Play bundles use Gradle packaging.
if [ "${ZIRAN_ANDROID_EDITION:-standard}" != gplay ]; then
    export ZIRAN_ANDROID_COMPRESSION=${ZIRAN_ANDROID_COMPRESSION:-maximum}
fi
# A direct development install needs just the selected phone's native code.
if [ "$mode" != build ]; then
    : "${ANDROID_SERIAL:?Set ANDROID_SERIAL to the selected Android device}"
    abi=$(adb -s "$ANDROID_SERIAL" shell getprop ro.product.cpu.abi | tr -d '\r')
    case "$abi" in
        armeabi-v7a|arm64-v8a|x86_64) ;;
        *) echo "unsupported Android ABI: $abi" >&2; exit 1 ;;
    esac
    case " ${ZIRAN_ANDROID_ABIS:-armeabi-v7a arm64-v8a} " in
        *" $abi "*) export ZIRAN_ANDROID_ABIS="$abi" ;;
        *) echo "device ABI $abi is not in ZIRAN_ANDROID_ABIS" >&2; exit 1 ;;
    esac
fi

# The SDK defaults to both ARM ABIs. Size optimization also enables Thumb-2
# on ARMv7. Keep single-device builds tuned for input and animation speed.
if [ "${ZIRAN_ANDROID_COMPRESSION:-}" = maximum ]; then
    case "${ZIRAN_ANDROID_ABIS:-armeabi-v7a arm64-v8a}" in
        *armeabi-v7a*arm64-v8a*|*arm64-v8a*armeabi-v7a*) optimization=-Oz ;;
        *) optimization=-O2 ;;
    esac
    export ZIRAN_ANDROID_OPTIMIZATION=${ZIRAN_ANDROID_OPTIMIZATION:-$optimization}
fi

# Stage the app's inputs beside the SDK's Android target, in the one build
# folder. The lock keeps a second build from replacing them underneath this one.
mkdir -p "$app/build/android"
work=$(cd "$app/build/android" && pwd -P)/input
exec 6>"$app/build/.breeze-android.lock"
flock 6
rm -rf "$work"
mkdir -p "$work"
trap 'rm -rf "$work"' EXIT
python3 "$app/../practice/figure/pack-models.py" --webp "$app/assets/figure" "$work/files/assets/figure"

if [ "$guest_test" = 1 ]; then
    printf '1' > "$work/files/guest-debug.txt"
    if [ -n "${BREEZE_GUEST_CATALOG_URL:-}" ]; then
        printf '%s' "$BREEZE_GUEST_CATALOG_URL" > "$work/files/guest-catalog-url.txt"
    fi
fi
export ZIRAN_ANDROID_ASSETS="$work/files"
# Merge the project launch theme with density-specific launcher artwork.
./ziran icons "$app/assets/icon.png" -o "$work/res"
cp -R "$app/android/res/." "$work/res/"
# Android resolves these resources by name and density. Encode only the staged
# launcher bitmaps. Match aapt2 PNG processing at fully transparent pixels.
python3 - "$work/res" <<'PYICONS'
from pathlib import Path
import sys
from PIL import Image

root = Path(sys.argv[1])
for pattern in ('drawable-*/icon.png', 'mipmap-*/ic_launcher_air.png',
                'drawable/ic_launcher_air_foreground.png', 'drawable-*/breeze_launch_logo.png'):
    for source in root.glob(pattern):
        target = source.with_suffix('.webp')
        with Image.open(source) as image, target.open('xb') as output:
            if image.format != 'PNG' or image.mode != 'RGBA' or image.info.get('icc_profile'):
                raise ValueError(f'Expected an unprofiled RGBA launcher PNG at {source}')
            clear = image.getchannel('A').point(lambda a: 255 if a == 0 else 0)
            image.paste((0, 0, 0, 0), mask=clear)
            image.save(output, 'WEBP', lossless=True, exact=True, method=6, quality=100)
            pixels = image.tobytes()
        with Image.open(target) as decoded:
            if decoded.size != image.size or decoded.convert('RGBA').tobytes() != pixels:
                raise ValueError(f'Launcher pixels changed at {source}')
        source.unlink()
PYICONS
# Static practice shortcuts must stay inside the installation that exposes them.
sed -i "s/android:targetPackage=\"xyz.waozi.inbe\"/android:targetPackage=\"$package\"/g" "$work/res/xml/shortcuts.xml"
export ZIRAN_ANDROID_RES="$work/res"
export ZIRAN_ANDROID_MANIFEST="$app/android/manifest.xml"
# On MTE-capable ARM64 devices, report the fault at the offending access.
# Keep timing, everyday debug installs and production on their normal policy.
if [ "$signing:$package" = debug:xyz.waozi.inbe.verification ]; then
    sed 's|android:memtagMode="async"|android:memtagMode="sync"|' \
        "$ZIRAN_ANDROID_MANIFEST" > "$work/manifest.xml"
    export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml"
fi
# Allow run-as only for the disposable Moto benchmark. Debug signing alone
# does not make the APK debuggable. Keep synthetic profiles offline.
if [ "$signing" = debug ] && [ "$package" = xyz.waozi.inbx ]; then
    sed -e 's|<application |<application android:debuggable="true" |' \
        -e '/<uses-sdk/i\    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />' \
        "$ZIRAN_ANDROID_MANIFEST" > "$work/manifest.xml"
    export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml"
    apk=breeze-timing.apk
fi
if [ "$signing" = local ]; then
    python3 - "$ZIRAN_ANDROID_MANIFEST" "$work/manifest.xml" <<'PYXML'
import sys
import xml.etree.ElementTree as ET
ET.register_namespace('android', 'http://schemas.android.com/apk/res/android')
ET.register_namespace('tools', 'http://schemas.android.com/tools')
tree = ET.parse(sys.argv[1])
tree.getroot().find('application').set(
    '{http://schemas.android.com/apk/res/android}label', 'Inner Breeze Latest')
for alias in tree.getroot().findall('application/activity-alias'):
    name = '{http://schemas.android.com/apk/res/android}name'
    alias.set(name, alias.get(name).replace('xyz.waozi.inbe.', 'xyz.waozi.inbe.local.', 1))
tree.write(sys.argv[2], encoding='utf-8', xml_declaration=True)
PYXML
    export ZIRAN_ANDROID_MANIFEST="$work/manifest.xml"
    export ZIRAN_ANDROID_SIGNING=unsigned
fi
export ZIRAN_ANDROID_PACKAGE="$package"
export ZIRAN_ANDROID_TARGET_SDK=36
export ZIRAN_ANDROID_IMAGE_TARGET=zx01
export ZIRAN_ANDROID_APK="$work/breeze.apk"
android/build.sh "$mode" "$app/app.tsx"

case "${ZIRAN_ANDROID_EDITION:-standard}" in
    standard) distribution=direct ;;
    fdroid|gplay) distribution=$ZIRAN_ANDROID_EDITION ;;
esac
if [ -f "$work/breeze.apk" ]; then
    set -- "$distribution" "$work/breeze.apk" --webp-guides
    if [ "$guest_test" = 1 ]; then set -- "$@" --moto-guests; fi
    BREEZE_ZIRAN="$PWD/ziran" python3 "$app/android/check-distribution.py" "$@"
fi

# The SDK writes a requested Play bundle directly to its final path.
if [ -n "${ZIRAN_ANDROID_BUNDLE:-}" ]; then
    test -s "$ZIRAN_ANDROID_BUNDLE"
    BREEZE_ZIRAN="$PWD/ziran" python3 "$app/android/check-distribution.py" gplay "$ZIRAN_ANDROID_BUNDLE" --webp-guides
    exit 0
fi
mv -f "$work/breeze.apk" "$app/build/$apk"
echo built "$app/build/$apk"
