#!/bin/bash
# Keep the loader and its HEVC decoder beside the app, including in a relocated
# AppImage, Flatpak or Snap. GModule resolves the basename via the launcher's
# library path. Register this cache in addition to the user's normal loaders.
set -euo pipefail
bin=$1
loader=${2:-$(pkg-config --variable=gdk_pixbuf_moduledir gdk-pixbuf-2.0)/libpixbufloader-heif.so}
codec=$(pkg-config --variable=libdir gdk-pixbuf-2.0)/libheif/plugins/libheif-libde265.so
mkdir -p "$bin/lib/heif"
install -m644 "$loader" "$bin/lib/libpixbufloader-heif.so"
install -m644 "$codec" "$bin/lib/heif/libheif-libde265.so"
query=$(pkg-config --variable=gdk_pixbuf_query_loaders gdk-pixbuf-2.0)
"$query" "$bin/lib/libpixbufloader-heif.so" | sed -E 's@^".*/libpixbufloader-heif\.so"$@"libpixbufloader-heif.so"@' > "$bin/lib/loaders.cache"
grep -Fxq '"libpixbufloader-heif.so"' "$bin/lib/loaders.cache"
grep -Eq '"image/hei[cf]"' "$bin/lib/loaders.cache"
for package in libheif1 libde265-0; do
    install -m644 "/usr/share/doc/$package/copyright" "$bin/LICENSE.$package"
done
install -m644 /usr/share/common-licenses/LGPL-3 "$bin/LICENSE.LGPL-3"
