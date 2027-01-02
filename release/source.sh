#!/bin/bash
# Cache the SDK and the independent application revisions required by Breeze.
set -euo pipefail
: "${RUNNER_TEMP:?Actions runner required}"
case "$#:${1:-}" in 0:|1:--zx) ;; *) echo "Usage: $0 [--zx]" >&2; exit 2 ;; esac
workspace="$RUNNER_TEMP/sdk"
sdk="$workspace/ziran/ziran"
revision=3dc46c391bbd5de06e34bbab2e255cc0639af877
python3 -B - "$workspace" "$revision" <<'PY'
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


sys.path.insert(0, 'release')
from sdk_pins import TOOLCHAIN, required_modules

workspace = Path(sys.argv[1])
revision = sys.argv[2]
sdk = workspace / 'ziran' / 'ziran'
packages = json.loads(Path('ziran.lock').read_text())['packages']
# Only the toolchain still uses gitlinks. Ziran resolves the locked module graph.
checkout(sdk, 'ziran/ziran', revision)
modules = required_modules(sdk, revision, packages)
download(sdk, 'submodule', 'update', '--init', '--recursive', '--depth=1', '--jobs=3', '--', *TOOLCHAIN)
subprocess.run(['./ziran', 'modules', 'install', *modules], cwd=sdk, check=True)

# The application sources are pinned by Breeze, independently of the SDK.
for name, record in packages.items():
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
# The cache excludes Breeze itself. Always package the triggering commit.
app="$workspace/waozi/breeze"
mkdir -p "$app"
if [ "${1:-}" = --zx ]; then
    git archive HEAD | tar -x -C "$app"
    exit 0
fi
# Stop here, not deep inside a platform build, when the SDK cannot build them.
python3 release/check-lock.py "$sdk" $(python3 -c "import json; print(' '.join('$sdk/modules/' + n.split('/')[1] for n in json.load(open('ziran.lock'))['packages'] if n.startswith('ziran/')))")
trap 'rm -rf -- "$app"' EXIT
git archive HEAD | tar -x -C "$app"
# The release archive unpacks to the ziran/ziran and waozi layout the release scripts resolve.
"$app/release/update-version.sh"
tar -czf "$RUNNER_TEMP/source.tar.gz" -C "$workspace" ziran waozi
