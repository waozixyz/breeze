"""Verify the pinned app graph without development links or installed modules.

Run exclusively in this checkout: the development profile/modules are moved
aside and restored in finally, including on a failing install/build. Package
contents are never edited. Artifacts must live outside the repository.
"""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--artifacts', required=True, type=Path)
parser.add_argument('--navigation', action='store_true', help='Also run native account/session navigation')
args = parser.parse_args()
artifacts = args.artifacts.resolve()
if artifacts == root or root in artifacts.parents:
    parser.error('Artifacts must be outside the checkout')
artifacts.mkdir(parents=True, exist_ok=True)
manifest = root / 'ziran.toml'
lock = root / 'ziran.lock'
original_manifest, original_lock = manifest.read_bytes(), lock.read_bytes()
compiler = root / '../../ziran/ziran/ziran'
env = dict(os.environ, XDG_CACHE_HOME=tempfile.mkdtemp(prefix='package-cache-', dir=artifacts))


def run(*command):
    subprocess.run(list(map(str, command)), cwd=root, env=env, check=True)


held = Path(tempfile.mkdtemp(prefix='breeze-development-', dir=artifacts))
moved = []
try:
    for name in ('ziran.local.toml', 'modules'):
        path = root / name
        if path.exists():
            path.rename(held / name)
            moved.append(name)
    run(compiler, 'install')
    if manifest.read_bytes() != original_manifest or lock.read_bytes() != original_lock:
        raise AssertionError('Pinned restore rewrote the manifest or lock')
    # The empty cache also lacks the liboqs source that release/prepare.sh makes.
    run('sh', root / '../../ziran/ziran/modules/oqs/prepare.sh')
    run(compiler, 'check', 'app.tsx')
    run(compiler, 'build', 'app.tsx', '-o', artifacts / 'breeze.zx')
    if args.navigation:
        run('python3', 'tests/session-navigation.py', '--case', 'account',
            '--artifacts', artifacts / 'navigation')
finally:
    # Backups are deliberately not auto-deleted if an OS restore operation fails.
    failures = []
    fresh = root / 'modules'
    if fresh.exists():
        destination = Path(tempfile.mkdtemp(prefix='restored-', dir=artifacts)) / 'modules'
        try:
            fresh.rename(destination)
        except OSError as error:
            failures.append(error)
    for name in reversed(moved):
        try:
            (held / name).rename(root / name)
        except OSError as error:
            failures.append(error)
    if manifest.read_bytes() != original_manifest:
        (artifacts / 'unexpected-ziran.toml').write_bytes(manifest.read_bytes())
        manifest.write_bytes(original_manifest)
    if lock.read_bytes() != original_lock:
        (artifacts / 'unexpected-ziran.lock').write_bytes(lock.read_bytes())
        lock.write_bytes(original_lock)
    if failures:
        raise OSError(f'Development restore failed; original files retained at {held}') from failures[0]
    held.rmdir()

print('PASS clean pinned package restore, source check and portable app build', flush=True)
print('lock sha256: ' + hashlib.sha256(original_lock).hexdigest(), flush=True)
