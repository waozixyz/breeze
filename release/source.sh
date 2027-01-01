#!/bin/bash
# Cache the SDK and the independent application revisions required by Breeze.
set -euo pipefail
: "${RUNNER_TEMP:?GitHub runner required}"
workspace="$RUNNER_TEMP/sdk"
sdk="$workspace/ziran/ziran"
revision=0205cd4be35285997bd7ae04857288ddcb0c5d7e
python3 - "$workspace" "$revision" <<'PY'
import json
from pathlib import Path
import subprocess
import sys
import time


def download(repo, *args):
    # A gateway error while fetching one module must not discard earlier downloads.
    for delay in (0, 5, 15):
        if delay:
            time.sleep(delay)
        result = subprocess.run(['git', '-C', repo, *args])
        if result.returncode == 0:
            return
    result.check_returncode()


def checkout(repo, name, commit):
    if not (repo / '.git').is_dir():
        subprocess.run(['git', 'init', '-q', repo], check=True)
        download(repo, 'fetch', '-q', '--depth=1', f'https://git.waozi.xyz/{name}.git', commit)
        subprocess.run(['git', '-C', repo, 'checkout', '-q', '--detach', 'FETCH_HEAD'], check=True)
    ref = subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip()
    if ref != commit:
        raise SystemExit('Wrong locked revision for ' + name)


workspace = Path(sys.argv[1])
revision = sys.argv[2]
sdk = workspace / 'ziran' / 'ziran'
packages = json.loads(Path('ziran.lock').read_text())['packages']
# The SDK build and its symlinks read the compiler, runtime, specification and
# module submodules at the SDK's own pins. The compiler's front ends are its own.
checkout(sdk, 'ziran/ziran', revision)
download(sdk, 'submodule', 'update', '--init', '--recursive', '--depth=1', '--jobs=4')

# The application sources are pinned by Breeze, independently of the SDK.
for name, record in packages.items():
    if 'source' not in record:
        continue
    source = record['source']
    repo = (workspace / 'waozi/breeze' / source).resolve()
    commit = record['commit']
    if name.startswith('waozi/') and repo.parent == workspace / 'waozi' and repo == workspace / name:
        checkout(repo, name, commit)
    elif name.startswith('ziran/') and repo == sdk / 'modules' / name.split('/')[1]:
        # Breeze builds every module from the SDK's own checkout, one root per
        # package, so the lock must name the commit the SDK pins.
        ref = subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip()
        if ref != commit:
            raise SystemExit(f'{name} is locked at {commit} but SDK {revision} pins {ref}; '
                             f'run release/pin-sdk.py {revision} and ziran update')
    else:
        raise ValueError(name)
PY
# Stop here, not deep inside a platform build, when the SDK cannot build them.
python3 release/check-lock.py "$sdk" $(python3 -c "import json; print(' '.join('$sdk/modules/' + n.split('/')[1] for n in json.load(open('ziran.lock'))['packages'] if n.startswith('ziran/')))")
# The cache excludes Breeze itself. Always package the triggering commit.
app="$workspace/waozi/breeze"
mkdir -p "$app"
trap 'rm -rf -- "$app"' EXIT
git archive HEAD | tar -x -C "$app"
# The release archive unpacks to the ziran/ziran and waozi layout the release scripts resolve.
"$app/release/update-version.sh"
tar -czf "$RUNNER_TEMP/source.tar.gz" -C "$workspace" ziran waozi
