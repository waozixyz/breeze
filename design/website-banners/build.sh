#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="$HOME/Documents/inner-breeze/Website-banners"
mkdir -p "$out"
node_modules/.bin/esbuild scenes.js --bundle --minify --outfile="$out/scenes.js"
assets=../../site/static/assets
cp index.html ../../site/static/images/logo.png "$assets"/radio/LICENSE-THREE.txt "$assets"/fonts/{bricolage-grotesque.woff2,BricolageGrotesque-OFL.txt} "$assets"/editorial/{newsreader.woff2,Newsreader-LICENSE.txt} "$out/"
