#!/bin/sh
# Build the React Native source in this folder with the stock toolchain:
# Metro, Hermes and Gradle. The generated project lives in build/rn.
#   benchmarks/react-native/stock.sh setup              create the project and install its packages
#   benchmarks/react-native/stock.sh build [ABI...]     release APK, armeabi-v7a unless told otherwise
#   benchmarks/react-native/stock.sh check              type-check against React Native's own types
set -eu

version=0.88.1
package=${BREEZE_RN_PACKAGE:-xyz.waozi.breeze.bench.rn}
src=$(cd "$(dirname "$0")" && pwd)
app=$(dirname "$(dirname "$src")")/build/rn

setup() {
  mkdir -p "$app"
  cd "$app"
  archive=$(npm pack "@react-native-community/template@$version" --silent)
  tar xzf "$archive" --strip-components=2 package/template
  rm "$archive" App.tsx index.js app.json
  rm -r ios __tests__
  npm install --no-audit --no-fund --save-exact \
    react-native-svg@15.16.2 \
    react-native-safe-area-context@5.11.1 \
    react-native-sound@0.13.0 \
    @react-native-async-storage/async-storage@3.2.1

  cat > metro.config.js <<'METRO'
const path = require("path");
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

const defaults = getDefaultConfig(__dirname);

module.exports = mergeConfig(defaults, {
  watchFolders: [path.resolve(__dirname, "../../benchmarks/react-native")],
  resolver: {
    assetExts: [...defaults.resolver.assetExts, "opus"],
    nodeModulesPaths: [path.resolve(__dirname, "node_modules")]
  }
});
METRO

  cd android
  sed -i 's/ndkVersion = ".*"/ndkVersion = "28.2.13676358"/' build.gradle
  sed -i \
    -e "s/applicationId \".*\"/applicationId \"$package\"/" \
    -e "s|storeFile file(.*)|storeFile file(System.getProperty(\"user.home\") + \"/.android/debug.keystore\")|" \
    -e 's|^react {|react {\n    entryFile = file("../../../../benchmarks/react-native/index.js")|' \
    -e 's|^android {|android {\n    androidResources { noCompress "opus" }|' \
    app/build.gradle
  sed -i 's/HelloWorld/Breeze/' app/src/main/java/com/helloworld/MainActivity.kt
  sed -i 's/HelloWorld/Breeze RN/' app/src/main/res/values/strings.xml
}

build() {
  abis=$(echo "${*:-armeabi-v7a}" | tr ' ' ',')
  cd "$app/android"
  ANDROID_HOME=${ANDROID_HOME:-$HOME/Android/Sdk} ./gradlew --no-daemon --max-workers=2 \
    -Pkotlin.compiler.execution.strategy=in-process \
    -PreactNativeArchitectures="$abis" :app:assembleRelease
  ls -l "$app/android/app/build/outputs/apk/release/app-release.apk"
}

check() {
  "$app/node_modules/.bin/tsc" --project "$src/tsconfig.json" --noEmit
}

command=${1:?setup, build or check}
shift
case $command in
  setup) setup ;;
  build) build "$@" ;;
  check) check ;;
  *)
    echo "benchmarks/react-native/stock.sh: unknown command $command" >&2
    exit 2
    ;;
esac
