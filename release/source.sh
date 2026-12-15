#!/bin/bash
# Materialize the SDK gitlinks once, before any platform or signing job runs.
set -euo pipefail
: "${RUNNER_TEMP:?GitHub runner required}"
sdk="$RUNNER_TEMP/sdk"
revision=2ba022bf9a2857724bcf999f584ddfe4b563aeaf
if [ ! -d "$sdk/.git" ]; then
git init -q "$sdk"
git -C "$sdk" fetch -q --depth 1 https://git.waozi.xyz/ziran/ziran.git "$revision"
git -C "$sdk" checkout -q --detach FETCH_HEAD
test "$(git -C "$sdk" rev-parse HEAD)" = "$revision"
python3 - "$sdk" <<'PY'
import json, subprocess, sys
from pathlib import Path
sdk = Path(sys.argv[1])
packages = json.loads(Path('ziran.lock').read_text())['packages']
paths = [('modules/' if name.startswith('ziran/') else 'apps/waozi/') + name.split('/')[1]
         for name in packages]
paths.append('apps/waozi/apps')
paths += ['modules/' + name for name in ('math', 'avif', 'namespace', 'gdx', 'terminal', 'react', 'ed25519', 'websocket', 'x25519')]
subprocess.run(['git', '-C', sdk, 'submodule', 'update', '--init', '--depth=1', '--jobs=6', '--', *sorted(set(paths))], check=True)
# The SDK pins working trees. The package installer also reads the exact
# historical blobs referenced by each [sources] entry in the app lock.
for name, record in packages.items():
    if 'source' in record:
        repo = (sdk / 'apps/waozi/breeze' / record['source']).resolve()
        if not repo.is_relative_to(sdk):
            raise ValueError(name)
        commit = record['commit']
        if subprocess.run(['git', '-C', repo, 'cat-file', '-e', commit]).returncode:
            subprocess.run(['git', '-C', repo, 'fetch', '--depth=1', 'origin', commit], check=True)
for name in ('practice', 'habits', 'lumi', 'diary', 'grants'):
    ref = subprocess.check_output(['git', '-C', sdk / 'apps/waozi' / name, 'rev-parse', 'HEAD'], text=True).strip()
    if packages['waozi/' + name]['commit'] != ref:
        raise SystemExit('SDK and Breeze disagree on ' + name)
PY
fi
test "$(git -C "$sdk" rev-parse HEAD)" = "$revision"
# Cache contains only the pinned SDK. The application always comes from HEAD.
mkdir -p "$sdk/apps/waozi/breeze"
git archive HEAD | tar -x -C "$sdk/apps/waozi/breeze"
cd "$sdk"
apps/waozi/breeze/release/update-version.sh
tar -czf "$RUNNER_TEMP/source.tar.gz" .
rm -rf -- "$sdk/apps/waozi/breeze"
