#!/bin/sh
# Build Inner Breeze as a relocatable Linux package, also for Taiji.
#     linux/package.sh [DIRECTORY]
# Start it with DIRECTORY/ziran-ui --config DIRECTORY/launch.json DIRECTORY/app.zx.
set -eu
cd "$(dirname "$0")/.."
package=${1:-build/taiji/inner-breeze}
../../ziran/ziran/ziran package app.tsx -o "$package"
# Practice reads its figures beside the image.
python3 ../practice/figure/pack-models.py assets/figure "$package/assets/figure"
