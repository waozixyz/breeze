#!/bin/sh
# Use the same Gradle inputs for the Google-enabled APK and its companion bundle.
set -eu
test "$1" = -p
"$BREEZE_GRADLE" -Dorg.gradle.jvmargs="-Xmx4g -XX:MaxMetaspaceSize=1g" "$@" bundleRelease
cp "$2/build/outputs/bundle/release/ziran-play-release.aab" "$BREEZE_BUNDLE"
