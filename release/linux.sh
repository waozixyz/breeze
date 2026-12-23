#!/bin/bash
set -euo pipefail
umask 022
app=../waozi/breeze
export ZIRAN_DISTRIBUTION=direct
# Capability remains opt-in; merchant activation is an independent issuer gate.
export ZIRAN_WALT_PAY=${ZIRAN_WALT_PAY:-0}
. "$app/android/version.properties"
arch=$(uname -m)
deb=$(dpkg --print-architecture)
id=xyz.waozi.inbe
work=$RUNNER_TEMP/packaging
out=$PWD/dist
prefix=$work/tree/usr
bin=$prefix/lib/inbe
mkdir -p "$bin/lib" "$prefix/bin" "$out" "$work/ssl"
install -m644 "$app/LICENSE" "$bin/LICENSE"
# The ML-DSA service requires the 3.5 provider, newer than Ubuntu 24.04's.
version=3.5.10
curl -fsSL --retry 3 "https://github.com/openssl/openssl/releases/download/openssl-$version/openssl-$version.tar.gz" -o "$work/ssl.tar.gz"
echo "809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03  $work/ssl.tar.gz" | sha256sum -c -
tar -xzf "$work/ssl.tar.gz" --strip-components=1 -C "$work/ssl"
(cd "$work/ssl" && ./Configure --prefix="$work/crypto" --libdir=lib no-tests no-docs && make -j3 build_sw && make install_sw)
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
    --without-libpsl --with-ca-bundle=/etc/ssl/certs/ca-certificates.crt --with-ca-path=/etc/ssl/certs && make -j3 && make install)
pkg-config --atleast-version=8.11.0 libcurl
"$work/crypto/bin/curl" --version | grep -w wss
install -m644 "$work/curl/COPYING" "$bin/LICENSE.curl"
./ziran build "$app/app.tsx" --target native -o "$bin/breeze"
chmod 755 "$bin/breeze"
python3 "$app/../practice/figure/pack-models.py" "$app/assets/figure" "$bin/assets/figure"
ldd "$bin/breeze" > "$work/deps"
grep -F "libcurl.so.4 => $work/crypto/lib/libcurl.so.4 " "$work/deps"
if grep 'not found' "$work/deps"; then exit 1; fi
# Mesa loads the system EGL vendor at runtime. Keep its Wayland ABI together.
while read -r name path; do
    case "$name" in libc.so.*|libm.so.*|libdl.so.*|libpthread.so.*|librt.so.*|libresolv.so.*|libEGL.so.*|libGLESv2.so.*|libGLdispatch.so.*|libwayland-client.so.*) continue ;; esac
    cp -L "$path" "$bin/lib/$name"
done < <(awk '$2=="=>" && $3 ~ /^\// {print $1, $3}' "$work/deps")
cat > "$prefix/bin/inbe" <<'SH'
#!/bin/sh
set -eu
app=$(dirname "$(readlink -f "$0")")/../lib/inbe
unset ZIRAN_INSTALLED_APP
export ZIRAN_ASSETS_BESIDE_EXECUTABLE=1
export LD_LIBRARY_PATH="$app/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
exec "$app/breeze" "$@"
SH
chmod +x "$prefix/bin/inbe"
install -Dm644 "$app/assets/icon.png" "$prefix/share/icons/hicolor/512x512/apps/$id.png"
mkdir -p "$prefix/share/applications"
cat > "$prefix/share/applications/$id.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Inner Breeze
Exec=inbe
Icon=$id
Categories=Utility;Sports;
Terminal=false
DESKTOP
cd "$work"
# The RPM and DEB install the same relocatable prefix.
mkdir -p rpm/BUILD rpm/RPMS rpm/SOURCES rpm/SPECS rpm/SRPMS rpm/BUILDROOT
cat > rpm/SPECS/inbe.spec <<SPEC
Name: inbe
Version: $versionName
Release: 1
Summary: Inner Breeze
License: BSD-3-Clause
AutoReqProv: no
Requires: mesa-libEGL, mesa-dri-drivers, libglvnd-gles, libwayland-client, shared-mime-info, ca-certificates
%description
Breathing, meditation, workouts and habit tracking.
%install
mkdir -p "%{buildroot}"
cp -a "$work/tree/." "%{buildroot}/"
%files
/usr/bin/inbe
/usr/lib/inbe
/usr/share/applications/$id.desktop
/usr/share/icons/hicolor/512x512/apps/$id.png
SPEC
rpmbuild -bb --define "_topdir $work/rpm" --define '__os_install_post %{nil}' rpm/SPECS/inbe.spec
cp rpm/RPMS/"$arch"/*.rpm "$out/"
mkdir tree/DEBIAN
cat > tree/DEBIAN/control <<CONTROL
Package: inbe
Version: $versionName
Architecture: $deb
Maintainer: Waozi <waozi@proton.me>
Depends: libc6 (>= 2.39), libegl1, libgles2, libwayland-client0, shared-mime-info, ca-certificates
Description: Inner Breeze breathing, meditation and habit tracking
CONTROL
dpkg-deb --root-owner-group --build tree "$out/inbe_${versionName}_$deb.deb"
mkdir -p flat/files
cp -a "$prefix/." flat/files/
cat > flat/metadata <<META
[Application]
name=$id
runtime=org.freedesktop.Platform/$arch/25.08
sdk=org.freedesktop.Sdk/$arch/25.08
command=inbe
META
flatpak build-finish --share=network --share=ipc --socket=x11 --socket=pulseaudio --device=dri flat
flatpak build-export --disable-sandbox repo flat stable
flatpak build-bundle repo "$out/inbe-$versionName-$arch.flatpak" "$id" stable
mkdir -p snap/meta/gui
cp -a "$prefix" snap/
cp "$prefix/share/icons/hicolor/512x512/apps/$id.png" snap/meta/gui/icon.png
sed -e 's/^Icon=.*/Icon=${SNAP}\/meta\/gui\/icon.png/' "$prefix/share/applications/$id.desktop" > snap/meta/gui/inbe.desktop
cat > snap/meta/snap.yaml <<SNAP
name: inbe
version: '$versionName'
summary: Inner Breeze
description: Breathing, meditation, workouts and habit tracking.
base: core24
architectures: [$deb]
grade: stable
confinement: strict
apps:
  inbe:
    command: usr/bin/inbe
    plugs: [network, desktop, x11, opengl, audio-playback]
SNAP
mksquashfs snap "$out/inbe_${versionName}_$arch.snap" -noappend -all-root -comp xz -processors 2
mkdir AppDir
cp -a "$prefix" AppDir/
cp "$prefix/share/applications/$id.desktop" AppDir/
cp "$prefix/share/icons/hicolor/512x512/apps/$id.png" AppDir/
ln -s usr/bin/inbe AppDir/AppRun
curl -fsSL --retry 3 "https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-$arch.AppImage" -o appimagetool
chmod +x appimagetool
ARCH="$arch" APPIMAGE_EXTRACT_AND_RUN=1 ./appimagetool AppDir "$out/inbe-linux-$arch.AppImage"
