#!/bin/bash
# Run in the SDK root. Cache only native dependencies, never APKs or signing inputs.
set -euo pipefail
: "${ZIRAN_ANDROID_ABIS:?Select Android ABIs before preparing dependencies}"
deps=${ZIRAN_ANDROID_DEPS:-build/android-deps}
manifest=$deps/breeze-deps.sha256
if [[ ${BREEZE_ANDROID_DEPS_HIT:-} == true ]]; then
    # Require an exact recipe match and verify every recorded file before linking.
    (cd "$deps" && sha256sum --check --quiet breeze-deps.sha256)
else
    # Mirror downloads can disconnect. The SDK verifies each source archive.
    export CURL_HOME="$RUNNER_TEMP/breeze-curl"
    mkdir -p "$CURL_HOME"
    printf '%s\n' 'retry = 4' 'retry-all-errors' 'retry-max-time = 120' > "$CURL_HOME/.curlrc"
    sh modules/audio/prepare-android.sh
    sh modules/mldsa44/prepare-android.sh
    (cd "$deps" && find . -type f ! -name breeze-deps.sha256 -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum) > "$manifest"
fi
for abi in $ZIRAN_ANDROID_ABIS; do
    for lib in ogg opus opusfile vorbis vorbisfile samplerate ssl crypto; do
        test -s "$deps/$abi/lib/lib$lib.a" || { echo "Missing $abi lib$lib.a" >&2; exit 1; }
    done
done
