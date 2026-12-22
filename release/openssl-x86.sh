#!/bin/sh
# Build Android OpenSSL for x86 and x86_64 into build/android-deps, the way
# modules/mldsa44/prepare-android.sh does for the arm ABIs: same version, same
# digest, same options. SDK 31f453442's script rejects the x86 ABIs; mldsa44
# b053fd5 adds them, so this goes away with the next SDK pin.
# Run from the SDK root, like release/android.sh.
set -eu
version=3.5.10
digest=809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03
root=$PWD
cache=$root/build/dependencies/openssl-$version
archive=$cache/openssl-$version.tar.gz
source=$cache/source
deps=${ZIRAN_ANDROID_DEPS:-$root/build/android-deps}
case "$deps" in /*) ;; *) deps=$root/$deps ;; esac
ndk=${ANDROID_NDK_HOME:?ANDROID_NDK_HOME is required}
toolchain=$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin
test -d "$toolchain" || { echo "Android NDK not found at $ndk" >&2; exit 1; }

mkdir -p "$cache"
if [ ! -f "$archive" ]; then
    curl -fsSL -o "$archive.download" \
        "https://github.com/openssl/openssl/releases/download/openssl-$version/openssl-$version.tar.gz"
    mv "$archive.download" "$archive"
fi
printf '%s  %s\n' "$digest" "$archive" | sha256sum -c -
if [ ! -f "$source/Configure" ]; then
    mkdir -p "$source"
    tar -xzf "$archive" --strip-components=1 -C "$source"
fi

export ANDROID_NDK_ROOT=$ndk
export PATH=$toolchain:$PATH
for abi in $ZIRAN_ANDROID_ABIS; do
    case "$abi" in
        x86) target=android-x86 ;;
        x86_64) target=android-x86_64 ;;
        *) echo "openssl-x86.sh builds x86 and x86_64 only, not $abi" >&2; exit 1 ;;
    esac
    mkdir -p "$cache/$abi"
    (
        cd "$cache/$abi"
        "$source/Configure" "$target" -D__ANDROID_API__=21 \
            no-shared no-module no-engine no-legacy no-tests no-apps no-docs \
            --prefix="$deps/$abi" --libdir=lib
        make -s -j2 build_libs
        make -s install_dev
    )
done
