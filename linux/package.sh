#!/bin/sh
# Build Inner Breeze as a relocatable Linux package, also for Taiji.
#     linux/package.sh [DIRECTORY]
# Start it with DIRECTORY/ziran-ui --config DIRECTORY/launch.json DIRECTORY/breeze.zx.
set -eu
cd "$(dirname "$0")/.."
package=${1:-build/taiji/inner-breeze}
ziran=../../ziran/ziran/ziran
"$ziran" build app.tsx --target zx -o build/breeze.zx
# Files of earlier builds: providers have a new name for each version.
rm -rf "$package/providers" "$package/app.zx"
# The machine code belongs to this image. If the SDK changes during this long step,
# repeat only this command: it finds the finished code in the cache.
"$ziran" package build/breeze.zx --sdk-from app.tsx -o "$package"
# Practice reads its figures beside the image.
python3 ../practice/figure/pack-models.py assets/figure "$package/assets/figure"
