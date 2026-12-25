#!/bin/sh
# Build the React Native source in this folder with the stock toolchain:
# Metro, Hermes and Gradle. The generated project lives in build/rn.
#   benchmarks/react-native/stock.sh setup              create the project and install its packages
#   benchmarks/react-native/stock.sh build [ABI...]     release APK, armeabi-v7a unless told otherwise
#   benchmarks/react-native/stock.sh check              type-check against React Native's own types
#   benchmarks/react-native/stock.sh src                type-check and Metro-bundle the portable production components in src/ (no Gradle)
#   benchmarks/react-native/stock.sh session            verify the actual Android session bundle uses Practice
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
  # The Android comparison uses the shared sources and Node's test runner.
  # Drop the starter screen and tooling for the removed template files.
  npm pkg delete scripts.ios scripts.test scripts.lint \
    dependencies.@react-native/new-app-screen \
    devDependencies.@react-native-community/cli-platform-ios \
    devDependencies.@react-native/eslint-config devDependencies.eslint \
    devDependencies.prettier devDependencies.@react-native/jest-preset \
    devDependencies.jest devDependencies.@types/jest \
    devDependencies.react-test-renderer devDependencies.@types/react-test-renderer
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
  watchFolders: [
    path.resolve(__dirname, "../../benchmarks/react-native"),
    path.resolve(__dirname, "../../../practice")
  ],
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

# Type-check and bundle the portable production components in src/ with the
# stock toolchain. The entry imports the real source files, never the
# benchmark's duplicated copies, so both steps fail if an import outside the
# benchmark folder stops resolving.
src_check() {
  # 1. stock TypeScript check against React Native's own types
  "$app/node_modules/.bin/tsc" --project "$src/src-tsconfig.json" --noEmit

  # 2. stock Metro bundle for Android, with a source map for module identity
  bundle=$app/_bundle/src-entry.android.bundle
  map=$bundle.map
  mkdir -p "$app/_bundle"
  (cd "$app" && ./node_modules/.bin/react-native bundle \
    --config "$src/src-metro.config.js" \
    --entry-file "$src/src-entry.tsx" \
    --platform android --dev false \
    --bundle-output "$bundle" \
    --sourcemap-output "$map")
  [ -s "$bundle" ] || {
    echo "benchmarks/react-native/stock.sh: Metro wrote no bundle" >&2
    exit 1
  }

  # 3. the bundle must carry the real src component, not a substitute: every
  # SVG path literal from the production source has to survive minification
  root=$(dirname "$(dirname "$src")")
  grep -oE '"M[^"]+"' "$root/src/navigation/app-icon.tsx" | sort -u |
  while IFS= read -r literal; do
    if ! grep -qF -- "$literal" "$bundle"; then
      echo "benchmarks/react-native/stock.sh: bundle is missing src/navigation/app-icon.tsx literal $literal" >&2
      exit 1
    fi
  done
  for marker in tablist breeze-tab- accessibilityLabel breeze-app-back; do
    if ! grep -qF -- "$marker" "$bundle"; then
      echo "benchmarks/react-native/stock.sh: bundle is missing src/navigation/tab-bar.tsx marker $marker" >&2
      exit 1
    fi
  done

  # 4. module identity: the source map must name the exact production files
  # and no benchmark module besides the entry itself
  node -e '
    const map = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const sources = map.sections ? map.sections.flatMap((s) => s.map.sources) : map.sources;
    const root = process.argv[2];
    const need = ["src/navigation/app-icon.tsx", "src/navigation/tab-bar.tsx", "src/navigation/page-header.tsx",
      "src/navigation/account-button.tsx", "src/profile/about.tsx"];
    const missing = need.filter((file) => sources.filter((s) => s === root + "/" + file).length !== 1);
    const extra = sources.filter(
      (s) => s.includes("benchmarks/react-native/") &&
        !s.endsWith("benchmarks/react-native/src-entry.tsx")
    );
    if (missing.length > 0 || extra.length > 0) {
      console.error("bundle modules wrong; missing:", missing,
        "benchmark modules:", extra);
      process.exit(1);
    }
    console.log("module identity ok:", sources.length, "modules");
  ' "$map" "$root"
  node --check < "$bundle"
  paths=$(grep -oE '"M[^"]+"' "$bundle" | wc -l)
  echo "src check ok: $(wc -c < "$bundle") bytes, $paths SVG paths present"
}

session_check() {
  check
  bundle=$app/_bundle/session.android.bundle
  mkdir -p "$app/_bundle"
  (cd "$app" && ./node_modules/.bin/react-native bundle \
    --entry-file ../../benchmarks/react-native/index.js \
    --platform android --dev false --max-workers 2 \
    --bundle-output "$bundle" --sourcemap-output "$bundle.map")
  node --check < "$bundle"
  node -e '
    const map = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const sources = map.sections ? map.sections.flatMap(s => s.map.sources) : map.sources;
    const root = process.argv[2];
    const files = ["pattern-phases.ts", "pattern-session.tsx", "pattern-face.tsx",
                   "pattern-settings.tsx", "pattern-actions.tsx", "playback-row.tsx"];
    for (const file of files) {
      const found = sources.filter(s => s.endsWith("/" + file));
      if (found.length !== 1 || found[0] !== root + "/" + file) {
        throw new Error(`Expected one production ${file}, found ${found.join(", ")}`);
      }
    }
    console.log("Shared Practice modules verified:", files.join(", "));
  ' "$bundle.map" "$(cd "$src/../../../practice/runners" && pwd)"
}

command=${1:?setup, build, check, session or src}
shift
case $command in
  setup) setup ;;
  build) build "$@" ;;
  check) check ;;
  src) src_check ;;
  session) session_check ;;
  *)
    echo "benchmarks/react-native/stock.sh: unknown command $command" >&2
    exit 2
    ;;
esac
