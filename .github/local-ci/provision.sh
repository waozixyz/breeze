# The Test job's machine for `make release-ready`: the runner's Ubuntu, the
# packages CI installs for native/browser tests, its pinned SDK and Bun.
# scripts/release-ready.sh uses standard Podman to run this recipe as
# root on the pinned base image (.github/local-ci/base-image), with the
# candidate's .github folder at /run/harmony-container/context.tar, and commit
# the result with these settings:
#   EM_NODE_JS=/usr/local/bin/bun EMSDK_NODE=/usr/local/bin/bun
#   EM_CONFIG=/opt/emsdk/.emscripten
#   PATH=/opt/emsdk/upstream/emscripten:/usr/local/bin:/usr/bin:/bin
set -eu
GO_VERSION=1.27.4
GO_SHA256=7226736c2339719cda28fbf3a54d71aa63bcefe376e98cef00034268dab24840
BUN_VERSION=1.4.2
BUN_SHA256=36368faef7527875d5ffa52e53cd48021741f2a83eb6208a8dd64068d422a913
profile=${1:-full}

context=/tmp/inbe-ci-context
mkdir -p "$context"
tar -xf /run/harmony-container/context.tar -C "$context"
set -- "$context/apt/test-packages.txt"
platform_packages=""
case "$profile" in
    apps-test) ;;
    full)
        set -- "$@" "$context/apt/web-packages.txt" "$context/apt/windows-packages.txt"
        platform_packages='openjdk-21-jdk-headless libdbus-glib-1-2 libxt6t64 libxtst6 libpci3'
        ;;
    *) echo "release-ready: unknown CI image profile $profile" >&2; exit 2 ;;
esac

# The hosted runner also ships git, Git LFS, curl, cmake, zip, jq, OpenSSL's
# headers, libsodium, D-Bus, Java 21 and the Android SDK
# (scripts/release-ready.sh mounts this machine's).
export DEBIAN_FRONTEND=noninteractive
apt-get update
# shellcheck disable=SC2046
apt-get install -y --no-install-recommends \
    git git-lfs python3 curl xz-utils make cmake zip unzip jq file libssl-dev \
    libsodium23 dbus libgtk-3-0t64 libasound2t64 $platform_packages \
    $(grep -hv '^#' "$@" | cut -d: -f2- | sort -u | tr '\n' ' ')
if [ "$profile" = full ]; then
    if [ -x /usr/bin/x86_64-w64-mingw32-gcc-win32 ]; then
        update-alternatives --set x86_64-w64-mingw32-gcc /usr/bin/x86_64-w64-mingw32-gcc-win32
    fi
    curl -fsSL https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o /tmp/chrome.deb
    apt-get install -y --no-install-recommends /tmp/chrome.deb
    rm -f /tmp/chrome.deb
fi
rm -rf /var/lib/apt/lists/*

# The locked Ziran TypeScript frontend builds with a local Go toolchain.
go_archive=/tmp/inbe-ci-go.tar.gz
curl -fsSL --retry 3 "https://go.dev/dl/go${GO_VERSION}.linux-amd64.tar.gz" -o "$go_archive"
printf '%s  %s\n' "$GO_SHA256" "$go_archive" | sha256sum -c -
tar -xzf "$go_archive" -C /opt
rm -f "$go_archive"
ln -s /opt/go/bin/go /usr/local/bin/go
go version

# Bun only: nothing in the image executes Node, including the SDK's cache bootstrap.
mkdir -p /opt/js-runtime
curl -fsSL "https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/bun-linux-x64.zip" \
    -o /opt/js-runtime/bun.zip
printf '%s  %s\n' "$BUN_SHA256" /opt/js-runtime/bun.zip | sha256sum -c -
unzip -q /opt/js-runtime/bun.zip -d /opt/js-runtime
mv /opt/js-runtime/bun-linux-x64/bun /usr/local/bin/bun
rm -rf /opt/js-runtime/bun.zip /opt/js-runtime/bun-linux-x64
bun --version
export EM_NODE_JS=/usr/local/bin/bun EMSDK_NODE=/usr/local/bin/bun

if [ "$profile" = full ]; then
    mkdir -p /opt/emsdk /opt/firefox
    curl -fsSL https://github.com/emscripten-core/emsdk/archive/refs/heads/main.tar.gz \
        | tar -xz -C /opt/emsdk --strip-components=1
    emscripten=$(cat "$context/emscripten-version")
    /opt/emsdk/emsdk install "$emscripten"
    /opt/emsdk/emsdk activate "$emscripten"
    /opt/emsdk/upstream/emscripten/embuilder build zlib
    chmod -R a+rwX /opt/emsdk/upstream/emscripten/cache
    curl -fsSL 'https://download.mozilla.org/?product=firefox-latest&os=linux64&lang=en-US' \
        | tar -xJ -C /opt/firefox --strip-components=1
    ln -s /opt/firefox/firefox /usr/local/bin/firefox
fi

rm -rf "$context"
