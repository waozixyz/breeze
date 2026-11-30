# WebP media compression (2026-11-30)

New media compression writes WebP through the libwebp encoder Breeze already
builds. Bundled artwork is WebP. AVIF stays as a decoder only: released
versions and existing user libraries still hold AVIF photos and replacement
records, and those remain readable through dav1d and `libkryonavif.so`.

A later on-device migration could transcode those existing AVIF originals and
generated replacements to WebP once every supported device can read WebP. After
that migration, AVIF decoding, dav1d, libavif and the `libkryonavif.so`
packaging path could be removed entirely.
