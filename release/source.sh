#!/bin/bash
# Cache the SDK and the independent application revisions required by Breeze.
set -euo pipefail
: "${RUNNER_TEMP:?GitHub runner required}"
workspace="$RUNNER_TEMP/sdk"
sdk="$workspace/ziran"
revision=31f453442645de742ef6048f275309f31bc0adaf
if [ ! -d "$sdk/.git" ]; then
    git init -q "$sdk"
    git -C "$sdk" fetch -q --depth 1 https://git.waozi.xyz/ziran/ziran.git "$revision"
    git -C "$sdk" checkout -q --detach FETCH_HEAD
fi
test "$(git -C "$sdk" rev-parse HEAD)" = "$revision"
python3 - "$workspace" <<'PY'
import json
from pathlib import Path
import subprocess
import sys

workspace = Path(sys.argv[1])
sdk = workspace / 'ziran'
packages = json.loads(Path('ziran.lock').read_text())['packages']
# The SDK build and its symlinks read the compiler, runtime, specification and
# module submodules at the SDK's own pins.
subprocess.run(['git', '-C', sdk, 'submodule', 'update', '--init', '--depth=1', '--jobs=8'], check=True)

# The application sources are pinned by Breeze, independently of the SDK.
for name, record in packages.items():
    if 'source' not in record:
        continue
    repo = (workspace / 'waozi/breeze' / record['source']).resolve()
    commit = record['commit']
    if name.startswith('waozi/') and repo.parent == workspace / 'waozi' and repo == workspace / name:
        if not (repo / '.git').is_dir():
            subprocess.run(['git', 'init', '-q', repo], check=True)
            subprocess.run(['git', '-C', repo, 'fetch', '-q', '--depth=1',
                            f'https://git.waozi.xyz/{name}.git', commit], check=True)
            subprocess.run(['git', '-C', repo, 'checkout', '-q', '--detach', 'FETCH_HEAD'], check=True)
        ref = subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip()
        if ref != commit:
            raise SystemExit('Wrong locked revision for ' + name)
    elif name.startswith('ziran/') and repo == sdk / 'modules' / name.split('/')[1]:
        # Source installs also read historical blobs from the module repositories.
        if subprocess.run(['git', '-C', repo, 'cat-file', '-e', commit]).returncode:
            subprocess.run(['git', '-C', repo, 'fetch', '--depth=1', 'origin', commit], check=True)
        # The SDK keeps its own module pins for its build. Breeze builds against
        # its locked revisions, so each one gets its own checkout for prepare.sh.
        locked = workspace / 'packages' / name.split('/')[1]
        if not (locked / '.git').is_dir():
            subprocess.run(['git', 'init', '-q', locked], check=True)
            subprocess.run(['git', '-C', locked, 'fetch', '-q', '--depth=1',
                            f'https://git.waozi.xyz/{name}.git', commit], check=True)
            subprocess.run(['git', '-C', locked, 'checkout', '-q', '--detach', 'FETCH_HEAD'], check=True)
        ref = subprocess.check_output(['git', '-C', locked, 'rev-parse', 'HEAD'], text=True).strip()
        if ref != commit:
            raise SystemExit('Wrong locked revision for ' + name)
    else:
        raise ValueError(name)
PY
# Stop here, not deep inside a platform build, when the SDK cannot build them.
python3 release/check-lock.py "$sdk" "$workspace/packages"
# The cache excludes Breeze itself. Always package the triggering commit.
app="$workspace/waozi/breeze"
mkdir -p "$app"
trap 'rm -rf -- "$app"' EXIT
git archive HEAD | tar -x -C "$app"
"$app/release/update-version.sh"
tar -czf "$RUNNER_TEMP/source.tar.gz" -C "$workspace" ziran waozi packages
