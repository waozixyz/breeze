#!/bin/sh
# Run CI's checks here before a release, the way CI runs them, so a release
# cannot go red after its phone check. `make release` requires a pass for the
# exact content it commits.
#
# The container is the Test job's machine: Ubuntu 24.04 with
# .github/apt/test-packages.txt and Bun (.github/local-ci/provision.sh), which
# Podman provisions from the pinned base image.
# It materializes one fixed commit in this checkout’s private overlay, including
# every tracked file. Source directories are recreated in the overlay so later
# edits and new files in the canonical checkout cannot enter the tests. Peers
# keep working on master; nothing this container writes reaches their checkout.
# Packages use the fixed lock without local overrides or untracked secrets.
# Build outputs reuse build/release-ready/ or build/release-ready-phone/; a run
# takes about 90 minutes.
#
# Covered: ci.yml Secret Scan, Package URLs, large-file guard, all three test
# shards, Chrome/Firefox add-ons and smoke, and release.yml's package
# compatibility test. Platform release builds remain separate.
#
#   sh scripts/release-ready.sh             every covered job; writes the stamp
#   sh scripts/release-ready.sh TARGET...   only these make targets; no stamp
# RELEASE_READY_INCREMENTAL=1 (targets only) keeps the times of files the
# commit did not change and the generated dependencies between runs, so a
# rebuild compiles only what changed (scripts/phone-install.sh and apps-test).
# RELEASE_READY_DNS optionally supplies a resolver when rootless DNS is broken.
# RELEASE_READY_GPU=auto exposes an installed NVIDIA driver for hardware tests;
# hardware requires it, and software retains the ordinary headless CI renderer.
set -eu

root=${RELEASE_READY_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)}
cd "$root"
commit=$(git rev-parse "${RELEASE_READY_REVISION:-HEAD}^{commit}")
# The full suite executes app/runtime/UI tests, which belong on physical Alpha.
# Target-only builds retain normal build routing and never produce a pass stamp.
if [ "$#" -eq 0 ] && [ "${RELEASE_READY_HOST:-alpha}" = alpha ]; then
    exec python3 scripts/release-ready-alpha.py "$@"
fi

# Legacy task/version names are aliases, never additional permanent outputs.
requested_output=${RELEASE_READY_OUTPUT:-build/release-ready}
output=$(python3 -c "$(git show "$commit:scripts/check-build-layout.py")" "$requested_output") || exit 2
if [ "$output" != "$requested_output" ]; then
    echo "release-ready: $requested_output reuses $output"
fi

# Lock before writing any output. Never follow an output symlink into another
# purpose's files. There is deliberately no scan or cleanup of old folders.
for directory in build "$output" "$output/build" build/release-ready build/release-ready/home; do
    if [ -L "$directory" ]; then
        echo "release-ready: refusing symlink $directory" >&2
        exit 2
    fi
done
mkdir -p "$output"
if [ -L "$output/lock" ]; then
    echo "release-ready: refusing symlink $output/lock" >&2
    exit 2
fi
exec 9>"$output/lock"
if ! flock -n 9; then
    echo "release-ready: another run is using $output" >&2
    exit 1
fi

# Every fixed-commit run uses the same home, including Ziran's URL+commit
# source cache and Gradle's downloads. Hold this lease until Podman exits:
# package tools may repair sources and build inside their cached checkouts.
# Different output purposes can queue, but cannot mutate this cache together.
cache="$root/build/release-ready"
mkdir -p "$cache"
if [ -L "$cache/cache.lock" ]; then
    echo "release-ready: refusing symlink $cache/cache.lock" >&2
    exit 2
fi
exec 8>"$cache/cache.lock"
echo "release-ready: waiting for the shared build cache"
flock 8
mkdir -p "$cache/home" "$output/build"

# The image runs JavaScript with Bun only; nothing in it executes Node. The
# tests use this machine's Bun (JS_RUNTIME, as for make), kept separate from
# the immutable source overlay.
runtime_directory="$cache/js-runtime"
mkdir -p "$runtime_directory"
runtime=$(command -v "${JS_RUNTIME:-bun}" 2>/dev/null || true)
if [ -z "$runtime" ] && [ -z "${JS_RUNTIME:-}" ] && [ -x "$HOME/.bun/bin/bun" ]; then
    runtime=$HOME/.bun/bin/bun
fi
if [ -z "$runtime" ] || [ "$(basename "$runtime")" != bun ]; then
    echo "release-ready: set JS_RUNTIME to an installed Bun executable; the CI image has no Node" >&2
    exit 2
fi
if [ ! -x "$runtime_directory/bun" ] || ! cmp -s "$runtime" "$runtime_directory/bun"; then
    cp "$runtime" "$runtime_directory/bun"
    chmod 755 "$runtime_directory/bun"
fi
container_runtime=/opt/js-runtime/bun
container_test_flags=${JS_TEST_FLAGS:-test}
container_linter=${ADDONS_LINTER:-"/opt/js-runtime/bun x --bun addons-linter"}
# The push hook runs the Linux app check by itself. Browser and cross-build
# tooling is only needed in the general-purpose image.
image_profile=full
if [ "$#" -eq 1 ] && [ "$1" = apps-test ]; then
    image_profile=apps-test
fi
image_tag=$({
    printf '%s\n' "$image_profile"
    git show "$commit:.github/local-ci/base-image"
    git show "$commit:.github/local-ci/provision.sh"
    git show "$commit:.github/apt/test-packages.txt"
    if [ "$image_profile" = full ]; then
        git show "$commit:.github/apt/web-packages.txt"
        git show "$commit:.github/apt/windows-packages.txt"
        git show "$commit:.github/emscripten-version"
    fi
} | sha256sum | cut -c1-12)-bun
image=localhost/inbe-ci:$image_tag

# Read the candidate from Git objects, never the changing files on disk.
content=$(python3 - "$commit" <<'PY_CONTENT'
import subprocess
import sys
import types
from pathlib import Path
module = types.ModuleType("phone_check")
module.__file__ = str(Path.cwd() / "scripts/phone-check.py")
sys.modules[module.__name__] = module
source = subprocess.check_output(["git", "show", sys.argv[1] + ":scripts/phone-check.py"], text=True)
exec(compile(source, module.__file__, "exec"), module.__dict__)
print(module.release_content(module.ROOT, sys.argv[1]))
PY_CONTENT
)
snapshot=$(git show "$commit:scripts/check-release-overlay.py")
incremental=""
if [ -n "${RELEASE_READY_INCREMENTAL:-}" ]; then
    [ "$#" -gt 0 ] || { echo "release-ready: RELEASE_READY_INCREMENTAL needs make targets; full runs start clean" >&2; exit 2; }
    incremental=1
fi

# Runs inside the container, from this variable rather than the script file,
# because resetting the overlay to HEAD may rewrite this script.
inside='set -eu
native_record=""
if [ -n "$RELEASE_READY_INCREMENTAL" ]; then
    times=build/incremental/source-times.json
    image_record=build/incremental/image-id
    if [ ! -f "$image_record" ] || [ "$(cat "$image_record")" != "$RELEASE_READY_IMAGE_ID" ]; then
        rm -f "$times"
        mkdir -p build/incremental
        printf "%s\n" "$RELEASE_READY_IMAGE_ID" > "$image_record"
    fi
    python3 -c "$RELEASE_READY_SNAPSHOT" /src "$RELEASE_READY_COMMIT" "$times"
    if [ "$#" -eq 1 ] && [ "$1" = apps-test ]; then
        native_build=build/incremental/vendor-builds
        native_record=$native_build/.passed-inputs
        native_recipes=$(git rev-parse "$RELEASE_READY_COMMIT:ziran.toml" \
            "$RELEASE_READY_COMMIT:ziran.lock" "$RELEASE_READY_COMMIT:Makefile" "$RELEASE_READY_COMMIT:mk")
        native_inputs=$(printf "%s\n" "$RELEASE_READY_IMAGE_ID" "$native_recipes" | sha256sum)
        if [ ! -f "$native_record" ] || [ "$(cat "$native_record")" != "$native_inputs" ]; then
            rm -rf "$native_build"
            mkdir -p "$native_build"
        fi
        # Keep the normal build path in the overlay. A failed run leaves no
        # record that would let the next run trust partially generated files.
        rm -f "$native_record"
        ln -s "$native_build" vendor-builds
    else
        for directory in droid/.gradle droid/.kotlin droid/build droid/app/build droid/app/.cxx; do
            mkdir -p "build/incremental/$directory"
            ln -s "/src/build/incremental/$directory" "$directory"
        done
    fi
else
    # Outputs this run builds from fresh times must not be trusted later
    # against the times recorded for another commit.
    rm -f build/incremental/source-times.json
    python3 -c "$RELEASE_READY_SNAPSHOT" /src "$RELEASE_READY_COMMIT"
fi
failed=""
job() {
    name=$1
    shift
    printf "\n==> %s\n" "$name"
    if ! "$@"; then
        failed="$failed
  $name"
    fi
}
package_urls() {
    test ! -f .gitmodules || { echo "Dependencies are Ziran packages, not submodules"; return 1; }
    bad=$(grep -nE "^[[:space:]]*git[[:space:]]*=" ziran.toml \
        | grep -vE "^[0-9]+:[[:space:]]*git[[:space:]]*=[[:space:]]*\"https://" || true)
    test -z "$bad" || { echo "Non-HTTPS package URL(s):$bad"; return 1; }
}
printf "\n==> Fetch Ziran packages (locked)\n"
sh scripts/packages.sh --locked
if [ "$#" -gt 0 ]; then
    job "make $*" make -k "$@"
else
    job "Secret Scan: app publisher" python3 scripts/check-package-publishers.py
    job "Secret Scan: version consistency" sh -c "python3 scripts/check-version.py && python3 tests/version_test.py"
    job "Secret Scan: tracked files and history" sh -c "python3 scripts/check-secrets.py --working-tree && python3 scripts/check-secrets.py --history"
    job "Package URLs are public HTTPS" package_urls
    job "Files over 1 MB" python3 scripts/check-file-size.py --since origin/master
    job "Test: make test" make -k test
    job "Test: make package-compat-test" make package-compat-test
    job "Browser add-ons: Chrome and Firefox" sh .github/local-ci/check-browser.sh
fi
if [ -n "$failed" ]; then
    printf "\nrelease-ready: FAILED:%s\n" "$failed"
    exit 1
fi
git diff --exit-code "$RELEASE_READY_COMMIT" -- .
if [ -n "$RELEASE_READY_INCREMENTAL" ]; then
    python3 -c "$RELEASE_READY_SNAPSHOT" --record-times /src "$times"
fi
if [ -n "$native_record" ]; then
    printf "%s\n" "$native_inputs" > "$native_record"
fi
if [ "$#" -gt 0 ]; then
    printf "\nrelease-ready: make %s passed\n" "$*"
else
    printf "\nrelease-ready: every covered local CI job passed\n"
fi'

# Containers here need no session keyring. Creating one counts against the
# account's kernel key quota (200 keys), which long-lived sessions fill, and
# a full quota stops every container from starting.
printf '[containers]\nkeyring = false\n' > "$output/containers.conf"
CONTAINERS_CONF_OVERRIDE="$root/$output/containers.conf"
export CONTAINERS_CONF_OVERRIDE

recipe_sha=$(git show "$commit:.github/local-ci/provision.sh" | sha256sum | cut -c1-64)
provision_image=1
if podman image exists "$image"; then
    provenance=$(podman image inspect --format \
        '{{index .Labels "org.innerbreeze.recipe-sha256"}}:{{index .Labels "org.innerbreeze.context-sha256"}}' "$image")
    context_sha=${provenance#*:}
    if [ "${provenance%:*}" = "$recipe_sha" ] && [ "${#context_sha}" -eq 64 ]; then
        case "$context_sha" in *[!0-9a-f]*) ;; *) provision_image=0 ;; esac
    fi
else
    image_status=$?
    if [ "$image_status" -gt 1 ]; then
        echo "release-ready: the container engine could not inspect the CI image" >&2
        exit "$image_status"
    fi
fi
if [ "$provision_image" -eq 1 ]; then
    # Run the candidate's recipe on the pinned base image and
    # commit the result with its provenance. Both inputs are hashed files
    # under build/, never the changing checkout.
    echo "release-ready: provisioning $image"
    base=$(git show "$commit:.github/local-ci/base-image")
    provision=$root/$output/provision
    rm -rf "$provision"
    mkdir -p "$provision"
    git archive --format=tar -o "$provision/context.tar" "$commit:.github"
    git show "$commit:.github/local-ci/provision.sh" > "$provision/provision.sh"
    context_sha=$(sha256sum < "$provision/context.tar" | cut -c1-64)
    # Standard Podman keeps provisioning reviewable and works without a
    # Harmony-specific engine extension. Commit only a successful recipe.
    (
        container="inbe-ci-provision-$image_tag-$$"
        trap 'podman rm -f "$container" >/dev/null' EXIT
        trap 'exit 130' HUP INT TERM
        podman create --pull=missing --name "$container" --user 0 --cgroups=disabled \
            -v "$provision:/run/harmony-container:ro" \
            "$base" sh /run/harmony-container/provision.sh "$image_profile" >/dev/null
        podman start --attach "$container"
        if ! printf '%s  %s\n' "$context_sha" "$provision/context.tar" \
                "$recipe_sha" "$provision/provision.sh" | sha256sum --check --status; then
            echo 'release-ready: provisioning inputs changed while the container ran' >&2
            exit 1
        fi
        podman commit \
            --change "LABEL org.innerbreeze.context-sha256=$context_sha" \
            --change "LABEL org.innerbreeze.recipe-sha256=$recipe_sha" \
            --change "LABEL org.innerbreeze.profile=$image_profile" \
            --change 'ENV EM_NODE_JS=/usr/local/bin/bun' \
            --change 'ENV EMSDK_NODE=/usr/local/bin/bun' \
            --change 'ENV EM_CONFIG=/opt/emsdk/.emscripten' \
            --change 'ENV PATH=/opt/emsdk/upstream/emscripten:/usr/local/bin:/usr/bin:/bin' \
            "$container" "$image"
    )
fi
image_id=$(podman image inspect --format '{{.Id}}' "$image")

rm -f "$output/stamp.json"
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
echo "release-ready: testing $(git log -1 --format='%h %s' "$commit")"

# Hosted runners have the Android SDK and NDK; the JNI layout tests use it.
android_sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}
android_mount=""
if [ -d "$android_sdk/ndk" ]; then
    android_mount="-v $android_sdk:/opt/android-sdk:ro -e ANDROID_HOME=/opt/android-sdk -e ANDROID_SDK_ROOT=/opt/android-sdk"
fi

status=0
dns_option=""
if [ -n "${RELEASE_READY_DNS:-}" ]; then
    case "$RELEASE_READY_DNS" in
        *[!0-9a-fA-F.:]*) echo "release-ready: RELEASE_READY_DNS must be an IP address" >&2; exit 2 ;;
    esac
    dns_option="--dns=$RELEASE_READY_DNS"
fi
run_release_container() {
    if gpu_helper=$(git show "$commit:scripts/release-ready-gpu.py" 2>/dev/null) && [ -n "$gpu_helper" ]; then
        python3 -c "$gpu_helper" "$@"
    elif [ "${RELEASE_READY_GPU:-software}" = hardware ]; then
        echo 'release-ready: the candidate has no hardware rendering helper' >&2
        return 2
    else
        "$@"
    fi
}
candidate_volume=
candidate_git=
if [ -n "${RELEASE_READY_CANDIDATE:-}" ]; then
    candidate_volume=$RELEASE_READY_CANDIDATE:/run/breeze-candidate:ro
    # Podman mounts this private tmpfs as root in the container namespace.
    # notmpcopyup keeps it empty: by default Podman copies the checkout's
    # own .git into it, and the candidate needs a fresh Git directory.
    candidate_git=/src/.git:mode=1777,notmpcopyup
fi
# shellcheck disable=SC2086
run_release_container \
    podman run --rm --pull=never --userns=keep-id --cgroups=disabled \
    $dns_option \
    -v "$root:/src:O" \
    -v "$root/$output/build:/src/build" \
    ${candidate_volume:+--volume="$candidate_volume"} \
    ${candidate_git:+--tmpfs="$candidate_git"} \
    -v "$cache/home:/home/ubuntu" \
    -v "$runtime_directory:/opt/js-runtime:ro" \
    $android_mount \
    -e HOME=/home/ubuntu -e XDG_CACHE_HOME=/home/ubuntu/.cache \
    -e GRADLE_USER_HOME=/home/ubuntu/.gradle \
    -e JS_RUNTIME="$container_runtime" -e JS_TEST_FLAGS="$container_test_flags" \
    -e ADDONS_LINTER="$container_linter" \
    -e EM_NODE_JS="$container_runtime" -e EMSDK_NODE="$container_runtime" \
    -e CI=true -e RELEASE_READY_COMMIT="$commit" \
    -e RELEASE_READY_ORIGIN="${RELEASE_READY_ORIGIN:-}" \
    -e RELEASE_READY_IMAGE_ID="$image_id" \
    -e RELEASE_READY_INCREMENTAL="$incremental" \
    -e RELEASE_READY_SNAPSHOT="$snapshot" \
    -w /src "$image" sh -c "$inside" release-ready "$@" || status=$?

if [ "$status" -ne 0 ]; then
    exit "$status"
fi
if [ "$#" -eq 0 ]; then
    printf '{\n  "passed": true,\n  "commit": "%s",\n  "content": "%s",\n  "started": "%s",\n  "finished": "%s"\n}\n' \
        "$commit" "$content" "$started" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$output/stamp.json"
    echo "release-ready: recorded $output/stamp.json for $(git log -1 --format=%h "$commit")"
fi

# The shared cache lock also serializes image retirement across gate runs.
if ! python3 - "$image" "$image_id" "$image_profile" <<'PY_IMAGES'
import json
import re
import subprocess
import sys

current_ref, current_id, profile = sys.argv[1:]
current_id = current_id.removeprefix("sha256:")
ref_pattern = r"localhost/inbe-ci:[0-9a-f]{12}-bun"
sha_pattern = r"[0-9a-f]{64}"
profile_label = "org.innerbreeze.profile"


def owned(labels):
    return (
        labels.get(profile_label) == profile
        and re.fullmatch(sha_pattern, labels.get("org.innerbreeze.recipe-sha256") or "")
        and re.fullmatch(sha_pattern, labels.get("org.innerbreeze.context-sha256") or "")
    )


# Podman filters references with a glob. Check the generated tag format below.
images = json.loads(subprocess.check_output([
    "podman", "image", "list", "--filter", "reference=localhost/inbe-ci:*-bun",
    "--filter", f"label={profile_label}={profile}", "--format", "json",
]))
previous = []
for entry in images or []:
    names = entry.get("Names") or entry.get("RepoTags") or []
    if len(names) != 1 or not re.fullmatch(ref_pattern, names[0]):
        continue
    ref = names[0]
    image_id = (entry.get("Id") or "").removeprefix("sha256:")
    if ref == current_ref or image_id == current_id or not re.fullmatch(sha_pattern, image_id):
        continue
    if isinstance(entry.get("Created"), int) and owned(entry.get("Labels") or {}):
        previous.append((entry["Created"], ref, image_id))

for _, ref, image_id in sorted(previous, reverse=True)[1:]:
    # Recheck the exact ref before removing it in case a tag changed since listing.
    result = subprocess.run(["podman", "image", "inspect", ref], capture_output=True)
    if result.returncode:
        continue
    inspected = json.loads(result.stdout)
    if len(inspected) != 1:
        continue
    entry = inspected[0]
    if (entry.get("RepoTags") != [ref]
            or (entry.get("Id") or "").removeprefix("sha256:") != image_id
            or not owned(entry.get("Labels") or {})):
        continue
    result = subprocess.run(["podman", "image", "rm", "--no-prune", ref])
    if result.returncode:
        print(f"release-ready: kept {ref} (Podman exit {result.returncode})", file=sys.stderr)
PY_IMAGES
then
    echo 'release-ready: could not retire superseded CI images' >&2
fi
