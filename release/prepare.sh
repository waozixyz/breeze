#!/bin/bash
set -euo pipefail
# Native ZX runners provision their toolchain on the host.
if [ "$#" -ne 1 ] || [ "$1" != --zx ]; then
    sudo apt-get update -qq
    sudo apt-get install -y --no-install-recommends build-essential clang cmake pkg-config libtool autoconf automake libsqlite3-dev libxml2-dev libx11-dev libxss-dev libgtk-3-dev libxft-dev libxrandr-dev libpango1.0-dev libcairo2-dev libpng-dev libwebp-dev libegl-dev libgles-dev libssl-dev libgdk-pixbuf-2.0-dev python3-pil python3-numpy p7zip-full "$@"
fi
# The portable key provider generates its pinned include in the SDK path-specific cache.
sh modules/oqs/prepare.sh
# Mount Breeze's locked module revisions from source.sh, including the native
# providers. No machine-local link or compiled cache is shipped to another job.
python3 - <<'PY'
from pathlib import Path
import json
root = Path.cwd()
packages = json.loads(Path('../../waozi/breeze/ziran.lock').read_text())['packages']
for app in Path('../../waozi').glob('*/ziran.toml'):
    if not app.with_name('ziran.lock').is_file():
        continue
    rows = ['[links]']
    for name in sorted(packages.keys() & json.loads(app.with_name('ziran.lock').read_text())['packages'].keys()):
        # ziran/* comes from the SDK's own modules, which source.sh checked
        # against the lock: one root per package.
        source = root / ('modules' if name.startswith('ziran/') else '../../waozi') / name.split('/')[1]
        source = source.resolve()
        if not source.is_dir():
            raise ValueError(name)
        if source != app.parent.resolve():
            rows.append(f'"{name}" = "{source}"')
    app.with_name('ziran.local.toml').write_text('\n'.join(rows) + '\n')
PY
(cd ../../waozi/breeze && ../../ziran/ziran/ziran install)
