#!/bin/sh
# A test-only instrumentation APK signed like the offline backup fixture.
set -eu
cd "$(dirname "$0")/../.."
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}
bt=$(ls -d "$sdk"/build-tools/* | sort -V | tail -1)
jar=$(ls -d "$sdk"/platforms/android-*/android.jar | sort -V | tail -1)
work=$(mktemp -d "${TMPDIR:-/tmp}/breeze-window.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
cat > "$work/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="xyz.waozi.inbe.windowcheck">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36"/>
  <application android:testOnly="true" android:allowBackup="false">
    <activity android:name="android.app.Activity" android:resizeableActivity="true" android:exported="true"/>
  </application>
  <instrumentation android:name=".WindowCheck" android:targetPackage="xyz.waozi.inbe.backupcheck"/>
</manifest>
XML
javac --release 8 -cp "$jar" -d "$work" tests/android/WindowCheck.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$work" "$work"/xyz/waozi/inbe/windowcheck/*.class
"$bt/aapt" package -f -I "$jar" -M "$work/AndroidManifest.xml" -F "$work/test.apk"
(cd "$work" && "$bt/aapt" add test.apk classes.dex)
mkdir -p build
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-key-alias androiddebugkey \
    --ks-pass pass:android --key-pass pass:android --out build/window-check.apk "$work/test.apk"
