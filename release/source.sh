#!/bin/bash
# Cache the SDK and the independent application revisions required by Breeze.
set -euo pipefail
: "${RUNNER_TEMP:?GitHub runner required}"
workspace="$RUNNER_TEMP/sdk"
sdk="$workspace/ziran"
revision=9e10ee50a75df02fcbf15e1e813e58cf67dc4c3c
if [ ! -d "$sdk/.git" ]; then
    git init -q "$sdk"
    git -C "$sdk" fetch -q --depth 1 https://git.waozi.xyz/ziran/ziran.git "$revision"
    git -C "$sdk" checkout -q --detach FETCH_HEAD
fi
test "$(git -C "$sdk" rev-parse HEAD)" = "$revision"
python3 - "$workspace" "$revision" <<'PY'
import json
from pathlib import Path
import subprocess
import sys

workspace = Path(sys.argv[1])
revision = sys.argv[2]
sdk = workspace / 'ziran'
packages = json.loads(Path('ziran.lock').read_text())['packages']
# The SDK build and its symlinks read the compiler, runtime, specification and
# module submodules at the SDK's own pins.
subprocess.run(['git', '-C', sdk, 'submodule', 'update', '--init', '--depth=1', '--jobs=8'], check=True)

# The application sources are pinned by Breeze, independently of the SDK.
for name, record in packages.items():
    if 'source' not in record:
        continue
    source = record['source'].replace('../../ziran/ziran/modules/', '../../ziran/modules/')
    repo = (workspace / 'waozi/breeze' / source).resolve()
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
# The release archive keeps the SDK directly under the workspace.
sed -i 's|[.][.]/[.][.]/ziran/ziran/modules/|../../ziran/modules/|g' "$app/ziran.toml" "$app/ziran.lock"
"$app/release/update-version.sh"
tar -czf "$RUNNER_TEMP/source.tar.gz" -C "$workspace" ziran waozi
