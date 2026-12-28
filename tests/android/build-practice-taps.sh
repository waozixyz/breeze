#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}
bt=$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)
jar=$(ls -d "$sdk"/platforms/android-*/android.jar | sort -V | tail -1)
work=$(mktemp -d "${TMPDIR:-/tmp}/practice-taps.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
cat > "$work/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="xyz.waozi.practicetaps">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36"/>
  <application android:testOnly="true" android:allowBackup="false"/>
  <instrumentation android:name=".PracticeTaps" android:targetPackage="xyz.waozi.inbx"/>
</manifest>
XML
javac --release 8 -cp "$jar" -d "$work" tests/android/PracticeTaps.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$work" "$work"/xyz/waozi/practicetaps/*.class
"$bt/aapt" package -f -I "$jar" -M "$work/AndroidManifest.xml" -F "$work/test.apk"
(cd "$work" && "$bt/aapt" add test.apk classes.dex)
mkdir -p build
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-key-alias androiddebugkey \
    --ks-pass pass:android --key-pass pass:android --out build/practice-taps.apk "$work/test.apk"
