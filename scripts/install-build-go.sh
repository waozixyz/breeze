#!/bin/sh
# Install the Go release used by the locked Ziran TypeScript frontend.
set -eu

destination=${1:?Usage: install-build-go.sh destination}
version=1.27.4
case "$(uname -sm)" in
    "Linux x86_64")
        arch=amd64
        checksum=7226736c2339719cda28fbf3a54d71aa63bcefe376e98cef00034268dab24840
        ;;
    "Linux aarch64")
        arch=arm64
        checksum=3392582988a273a87ab5043ee1b2c9c17a2c3c00580bf9326c47a2e0aaaeac92
        ;;
    *)
        echo "Unsupported host for the Go $version build toolchain." >&2
        exit 1
        ;;
esac

mkdir -p "$destination/bin"
toolchain="$destination/go-$version"
if [ "$(GOTOOLCHAIN=local "$toolchain/bin/go" env GOVERSION 2>/dev/null || true)" != "go$version" ]; then
    archive="go$version.linux-$arch.tar.gz"
    temporary=$(mktemp -d "$destination/.install.XXXXXXXX")
    trap 'rm -rf "$temporary"' EXIT
    trap 'exit 130' HUP INT TERM
    curl -fsSL --retry 3 "https://go.dev/dl/$archive" -o "$temporary/$archive"
    printf '%s  %s\n' "$checksum" "$temporary/$archive" | sha256sum -c -
    # Flatpak's namespace-mapped root cannot chown to arbitrary archive IDs.
    tar --no-same-owner -xzf "$temporary/$archive" -C "$temporary"
    rm -rf "$toolchain"
    mv -T "$temporary/go" "$toolchain"
fi
ln -sfn "../go-$version/bin/go" "$destination/bin/go"
