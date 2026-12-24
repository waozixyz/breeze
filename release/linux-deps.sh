#!/bin/bash
# Only the installed libraries and tools cross runs. Never restore the app or its build tree.
set -euo pipefail
umask 022
work=${RUNNER_TEMP:?}/packaging
prefix=$work/crypto

# Cover file contents, permissions and link targets. Ignore runner IDs and times.
checksum() {
    tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -cf - -C "$prefix" . | sha256sum
}

if [[ ${BREEZE_LINUX_DEPS_HIT:-} == true ]]; then
    checksum | cmp - "$work/crypto.sha256"
else
    # The ML-DSA service requires the 3.5 provider, newer than Ubuntu 24.04's.
    version=3.5.10
    mkdir -p "$work/ssl"
    curl -fsSL --retry 3 "https://github.com/openssl/openssl/releases/download/openssl-$version/openssl-$version.tar.gz" -o "$work/ssl.tar.gz"
    echo "809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03  $work/ssl.tar.gz" | sha256sum -c -
    tar -xzf "$work/ssl.tar.gz" --strip-components=1 -C "$work/ssl"
    (cd "$work/ssl" && ./Configure --prefix="$work/crypto" --libdir=lib no-tests no-docs && make -j"${ZIRAN_BUILD_JOBS:-3}" build_sw && make install_sw)
    export PKG_CONFIG_PATH="$work/crypto/lib/pkgconfig"
    export LD_LIBRARY_PATH="$work/crypto/lib"
    # The WebSocket provider requires libcurl >= 8.11. Ubuntu 24.04 supplies 8.5.
    # Build against the same OpenSSL as the rest of the app on both architectures.
    mkdir -p "$work/curl"
    curl -fsSL --retry 4 --retry-all-errors https://curl.se/download/curl-8.24.0.tar.xz -o "$work/curl.tar.xz"
    echo "fc2186817a3966cc99567da5d7284bcd5ed0538d654a634f666ebeeeebe4b174  $work/curl.tar.xz" | sha256sum -c -
    tar -xJf "$work/curl.tar.xz" --strip-components=1 -C "$work/curl"
    (cd "$work/curl" && ./configure --prefix="$work/crypto" --libdir="$work/crypto/lib" --with-openssl="$work/crypto" \
        --enable-websockets --disable-static --disable-docs --disable-ldap --disable-ldaps \
        --without-libpsl --with-ca-bundle=/etc/ssl/certs/ca-certificates.crt --with-ca-path=/etc/ssl/certs && make -j"${ZIRAN_BUILD_JOBS:-3}" && make install)
    install -m644 "$work/curl/COPYING" "$prefix/LICENSE.curl"
    checksum > "$work/crypto.sha256"
fi

export PKG_CONFIG_PATH="$prefix/lib/pkgconfig" LD_LIBRARY_PATH="$prefix/lib"
for package in openssl libcurl; do
    test "$(pkg-config --variable=prefix "$package")" = "$prefix"
done
pkg-config --atleast-version=3.5.0 openssl
pkg-config --atleast-version=8.11.0 libcurl
"$prefix/bin/curl" --version | grep -w wss
