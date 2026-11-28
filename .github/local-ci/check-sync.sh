#!/bin/sh
# Reset only the server's private overlay, never its canonical checkout.
set -eu
server=/sync-server
filesystem=$(stat -f -c %T "$server")
if [ "$filesystem" != overlayfs ]; then
    echo "release-ready: sync server is not a private overlay" >&2
    exit 2
fi
commit=$(cat .github/sync-test-server-commit)
python3 -c "$RELEASE_READY_SNAPSHOT" "$server" "$commit"
# Initialize the pinned dependency in this private overlay. Alpha may have
# no canonical submodule, or its checkout may track a different server commit.
# Both the work tree and its Git directory stay under the proven overlay.
git -c safe.directory="$server" -C "$server" submodule update --init --checkout -- vendor/liboqs
expected=$(git -c safe.directory="$server" -C "$server" rev-parse HEAD:vendor/liboqs)
actual=$(git -c safe.directory="$server/vendor/liboqs" -C "$server/vendor/liboqs" rev-parse HEAD)
if [ "$expected" != "$actual" ]; then
    echo "release-ready: private Mesh overlay's liboqs must match the CI pin" >&2
    exit 2
fi
if [ -n "$(git -c safe.directory="$server/vendor/liboqs" -C "$server/vendor/liboqs" status --porcelain --untracked-files=all)" ]; then
    echo "release-ready: private Mesh overlay's liboqs must be pristine" >&2
    exit 2
fi
# Emscripten's PATH entry holds a cmake directory, which make's own command
# lookup would try to run instead of the cmake program. The server generates
# its Go with Ziran, Breeze's own toolchain.
# Carry the verified checkout identity into its artifact manifest. Nested Git
# calls need not inherit this script's scoped ownership exception.
make /src/build/packages/ziran/build/bin/zi2c
make -C "$server" BUILD_DIR="$server/build" CMAKE="$(command -v cmake)" \
    LIBOQS_COMMIT="$actual" ZIRAN=/src/build/packages/ziran/build/bin/ziran build
MESH_BIN="$server/mesh" make sync-server-test
git -c safe.directory="$server" -C "$server" diff --exit-code "$commit" -- .
