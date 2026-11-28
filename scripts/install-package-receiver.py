#!/usr/bin/env python3
"""Install the existing signed package receiver, without publishing any package."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shlex
import subprocess

ROOT = Path(__file__).resolve().parents[1]


DEFAULT_DIRECTORY = '/opt/daochi/inbe-package-receiver'


def wrapper(store, directory=DEFAULT_DIRECTORY):
    return '''#!/usr/bin/python3
# Managed by Inbe package receiver.
import os, shlex, sys
store = STORE
original = os.environ.get("SSH_ORIGINAL_COMMAND", "")
arguments = shlex.split(original) if original else ["inbe-packages", *sys.argv[1:]]
if arguments != ["inbe-packages", store]:
    raise SystemExit("Only the configured signed package upload is permitted")
os.environ["SSH_ORIGINAL_COMMAND"] = shlex.join(arguments)
os.execv(sys.executable, [sys.executable, RECEIVER,
    "--receive-archive", "--store", store,
    "--publishers", PUBLISHERS])
'''.replace('STORE', repr(store)).replace('RECEIVER', repr(directory + '/package-release.py')).replace(
        'PUBLISHERS', repr(directory + '/publishers.json'))


def install(target, store, directory=DEFAULT_DIRECTORY, expected_sha256=None):
    if not re.fullmatch(r'[A-Za-z0-9_.@-]+', target) or target.startswith('-'):
        raise ValueError('invalid SSH target')
    if not store.startswith('/') or any(c in store for c in '\n\r\0'):
        raise ValueError('package store must be absolute')
    if directory not in (DEFAULT_DIRECTORY, '/opt/inbe-packages'):
        raise ValueError('unknown receiver installation directory')
    if expected_sha256 is not None and not re.fullmatch('[0-9a-f]{64}', expected_sha256):
        raise ValueError('invalid previous receiver hash')
    # The receiver imports the release format from the Apps package beside it.
    configuration = dict(store=store, directory=directory, expected_sha256=expected_sha256, files={
        'node_release.py': (ROOT / 'build/packages/apps/scripts/node_release.py').read_text(),
        'package-release.py': (ROOT / 'scripts/package-release.py').read_text(),
        'practice_content.py': (ROOT / 'scripts/practice_content.py').read_text(),
        'practice_media.py': (ROOT / 'scripts/practice_media.py').read_text(),
        'publishers.json': (ROOT / 'apps/publishers.json').read_text(),
        'inbe-packages': wrapper(store, directory)})
    remote = r'''
from pathlib import Path
import fcntl, hashlib, json, os, shutil, subprocess, sys, tempfile
configuration = json.load(sys.stdin)
store = Path(configuration['store'])
if not store.is_dir() or store.is_symlink():
    raise RuntimeError('Refusing an absent or symlinked package store')
lock = open('/var/lock/daochi-deploy.lock', 'a')
fcntl.flock(lock, fcntl.LOCK_EX)
directory = Path(configuration['directory'])
launcher = Path('/usr/local/bin/inbe-packages')
if launcher.exists() and 'Managed by Inbe package receiver.' not in launcher.read_text():
    raise RuntimeError('Refusing to replace an unrelated package launcher')
previous = directory / 'package-release.py'
expected = configuration['expected_sha256']
if directory.is_symlink():
    raise RuntimeError('Refusing a symlinked receiver')
if expected is not None:
    if not previous.is_file() or hashlib.sha256(previous.read_bytes()).hexdigest() != expected:
        raise RuntimeError('Installed receiver changed since inspection')
elif directory.exists() and not (directory / 'managed.json').exists():
    raise RuntimeError('Inspect the legacy receiver and provide its expected SHA-256')
directory.mkdir(mode=0o755, parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix='receiver-', dir=directory) as temporary:
    stage = Path(temporary)
    for name, text in configuration['files'].items():
        (stage / name).write_text(text)
    subprocess.run([sys.executable, '-m', 'py_compile', str(stage / 'node_release.py'),
                    str(stage / 'package-release.py'), str(stage / 'practice_content.py'),
                    str(stage / 'practice_media.py'),
                    str(stage / 'inbe-packages')], check=True)
    subprocess.run([sys.executable, str(stage / 'package-release.py'), '--help'],
                    check=True, stdout=subprocess.DEVNULL)
    if expected is not None:
        recovery = directory / 'backup' / expected
        recovery.mkdir(mode=0o700, parents=True, exist_ok=True)
        for name in ('node_release.py', 'practice_content.py', 'practice_media.py', 'publishers.json', 'package-release.py'):
            original = directory / name
            if original.exists() and not (recovery / name).exists():
                shutil.copy2(original, recovery / name)
    hashes = {}
    for name in ('node_release.py', 'practice_content.py', 'practice_media.py', 'publishers.json', 'package-release.py'):
        target = directory / name
        (stage / name).chmod(0o644)
        os.replace(stage / name, target)
        hashes[name] = hashlib.sha256(target.read_bytes()).hexdigest()
    # The small launcher is installed last, after its imports are ready.
    (stage / 'inbe-packages').chmod(0o755)
    os.replace(stage / 'inbe-packages', launcher)
    hashes['inbe-packages'] = hashlib.sha256(launcher.read_bytes()).hexdigest()
    receipt = dict(installed=True, directory=str(directory), package_store=str(store), files=hashes,
                   packages_published=False)
    (directory / 'managed.json').write_text(json.dumps(receipt, indent=2) + '\n')
print(json.dumps(receipt))
'''
    options = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
               '-o', 'ConnectTimeout=8', '--', target, 'python3 -c ' + shlex.quote(remote)]
    result = subprocess.run(options, input=json.dumps(configuration), text=True,
                            capture_output=True, check=True)
    receipt = json.loads(result.stdout)
    saved = ROOT / 'backup/practice-downloads/receiver-install.json'
    saved.parent.mkdir(parents=True, exist_ok=True)
    saved.write_text(json.dumps(receipt, indent=2) + '\n')
    print('Signed package receiver installed; no packages published.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ssh-target', required=True)
    parser.add_argument('--store', required=True)
    parser.add_argument('--directory', default=DEFAULT_DIRECTORY,
                        choices=(DEFAULT_DIRECTORY, '/opt/inbe-packages'))
    parser.add_argument('--expected-sha256', help='Inspected receiver hash when upgrading a legacy installation')
    arguments = parser.parse_args()
    install(arguments.ssh_target, arguments.store, arguments.directory, arguments.expected_sha256)
