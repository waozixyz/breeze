#!/usr/bin/env python3
"""Run the fixed release candidate on physical Alpha without changing its tree."""
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys

ROOT = Path.cwd()
SSH = ['ssh', '-F', str(Path.home() / '.ssh/alpha.conf'), 'alpha']


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()


def remote(command, **kwargs):
    return subprocess.run([*SSH, command], check=True, **kwargs)


def run_candidate(command, commit, base):
    """Stream the candidate, including history for the full release checks."""
    pack = ['git', 'pack-objects', '--stdout', '--threads=1', '--window-memory=64m']
    if base:
        pack.append('--revs')
        objects = commit + '\n' + base
    else:
        objects = git('rev-list', '--objects', '--no-object-names', '--max-count=1', commit)
    with subprocess.Popen(pack,
                          cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as producer:
        producer.stdin.write((objects + '\n').encode())
        producer.stdin.close()
        try:
            result = subprocess.run([*SSH, shlex.join(command)], stdin=producer.stdout)
        finally:
            producer.stdout.close()
        # Lease expiry closes the reader before it can consume the Git pack.
        if producer.wait() != 0 and result.returncode != os.EX_TEMPFAIL:
            raise RuntimeError('Candidate object transfer failed')
    return result.returncode


def record_stamp(stamp, output, commit):
    """Accept only Alpha's real pass for the exact candidate content."""
    data = json.loads(stamp)
    identity = git('show', commit + ':scripts/phone-check.py')
    scope = {'__file__': str(ROOT / 'scripts/phone-check.py'), '__name__': 'release_identity'}
    exec(compile(identity, scope['__file__'], 'exec'), scope)
    expected_content = scope['release_content'](ROOT, commit)
    if (data.get('passed') is not True or data.get('commit') != commit
            or data.get('content') != expected_content):
        raise RuntimeError('Alpha did not produce a passing stamp for this candidate')
    destination = ROOT / output / 'stamp.json'
    for path in (ROOT / 'build', destination.parent, destination):
        if path.is_symlink():
            raise RuntimeError('Refusing symlink release output')
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(stamp)
    print('release-ready: copied the actual Alpha pass stamp for ' + commit)


def main():
    commit = git('rev-parse', os.environ.get('RELEASE_READY_REVISION', 'HEAD') + '^{commit}')
    runtime = shutil.which(os.environ.get('JS_RUNTIME', 'bun'))
    if not runtime and 'JS_RUNTIME' not in os.environ:
        candidate = Path.home() / '.bun/bin/bun'
        runtime = str(candidate) if candidate.is_file() else None
    if not runtime or Path(runtime).name != 'bun':
        raise RuntimeError('Set JS_RUNTIME to the installed Bun executable')
    origin = git('remote', 'get-url', 'origin')
    if origin != 'https://git.waozi.xyz/waozi/breeze.git':
        raise RuntimeError('The Alpha gate requires the canonical Breeze origin')
    output = os.environ.get('RELEASE_READY_OUTPUT', 'build/release-ready')
    layout = git('show', commit + ':scripts/check-build-layout.py')
    output = subprocess.check_output([sys.executable, '-c', layout, output], text=True).strip()
    # Carry the explicitly selected runtime as a binary, independently of sources.
    remote('mkdir -p /tmp/breeze-release-tools')
    with open(runtime, 'rb') as stream:
        remote('cat > /tmp/breeze-release-tools/bun', stdin=stream)
    remote('chmod 755 /tmp/breeze-release-tools/bun')
    with open(runtime, 'rb') as stream:
        expected_runtime = hashlib.file_digest(stream, 'sha256').hexdigest()
    actual_runtime = remote('sha256sum /tmp/breeze-release-tools/bun', capture_output=True, text=True).stdout.split()[0]
    if actual_runtime != expected_runtime:
        raise RuntimeError('Alpha Bun differs from the explicitly selected runtime')
    base = '' if sys.argv[1:] == ['apps-test'] else git('rev-parse', 'refs/remotes/origin/master^{commit}')
    environment = dict(RELEASE_READY_HOST='local', RELEASE_READY_ORIGIN=origin, RELEASE_READY_BASE=base,
                       RELEASE_READY_REVISION=commit, RELEASE_READY_OUTPUT=output,
                       JS_RUNTIME='/tmp/breeze-release-tools/bun',
                       RELEASE_READY_GPU=os.environ.get('RELEASE_READY_GPU', 'auto'),
                       CC='/usr/bin/cc', HOST_CC='/usr/bin/cc', HARMONY_DESKTOP_RECOVERY='0')
    for name in ('RELEASE_READY_DNS', 'RELEASE_READY_INCREMENTAL', 'JS_TEST_FLAGS', 'ADDONS_LINTER',
                 'WEB_SMOKE_BROWSER_ARGS', 'WEB_SMOKE_CHROMIUM_ARGS'):
        if name in os.environ:
            environment[name] = os.environ[name]
    setup = '''import json,os,subprocess,sys,tempfile
from pathlib import Path
root=Path.home()/'Projects/waozixyz/apps/breeze'
if root.resolve(strict=True)!=root or not (root/'build').is_dir():
 raise RuntimeError('Alpha Breeze build directory is unavailable')
available=next(line for line in Path('/proc/meminfo').read_text().splitlines() if line.startswith('MemAvailable:'))
if int(available.split()[1])<2*1024*1024:
 raise RuntimeError('The Alpha gate needs 2 GiB available to start')
os.chdir(root)
os.environ.update(json.loads(sys.argv[1]))
os.environ['RELEASE_READY_ROOT']=str(root)
for key in ('DISPLAY','WAYLAND_DISPLAY','XAUTHORITY','DBUS_SESSION_BUS_ADDRESS'):
 os.environ.pop(key,None)
tools=Path('/tmp/breeze-container-tools')
paths=[str(Path.home()/'.local/bin'),'/usr/bin','/bin']
if (tools/'root/usr/bin/podman').is_file():
 paths.insert(0,str(tools/'root/usr/bin'))
 os.environ['CONTAINERS_CONF']=str(tools/'containers.conf')
os.environ['PATH']=':'.join(paths)
commit=os.environ['RELEASE_READY_REVISION']
# Keep the browser profiles and test scratch off Alpha's quota-limited /tmp.
with (tempfile.TemporaryDirectory(prefix='breeze-alpha-',dir=root/'build') as scratch,
      tempfile.TemporaryDirectory(prefix='breeze-candidate-',dir='/var/tmp') as directory):
 os.environ['TMPDIR']=scratch
 subprocess.run(['git','init','--quiet','--bare',directory],check=True)
 os.environ['GIT_DIR']=directory
 subprocess.run(['git','index-pack','--stdin','--threads=1'],check=True)
 base=os.environ['RELEASE_READY_BASE']
 if base:
  subprocess.run(['git','update-ref','refs/remotes/origin/master',base],check=True)
 else:
  (Path(directory)/'shallow').write_text(commit+chr(10))
 script=subprocess.check_output(['git','show',commit+':scripts/release-ready.sh'],text=True)
 os.environ['RELEASE_READY_CANDIDATE']=directory
 raise SystemExit(subprocess.call(['sh','-c',script,'scripts/release-ready.sh',*sys.argv[2:]]))'''
    # Native CI takes a shared lease on this inode. Keep the exclusive FD
    # inside the resource scope and open through candidate setup and testing.
    lease = '''set -eu
exec 9</run/lock/ziran-benchmark.lock
echo 'release-ready: waiting for the Alpha native CI lease' >&2
flock -x -w 1800 -E 75 9 || {
    status=$?
    if [ "$status" -eq 75 ]; then
        echo 'release-ready: Alpha native CI lease wait expired' >&2
    fi
    exit "$status"
}
echo 'release-ready: acquired the Alpha native CI lease' >&2
exec "$@"'''
    cpus = os.environ.get('RELEASE_READY_CPUS', '6,7')
    command = ['systemd-run', '--user', '--scope', '--quiet', '--expand-environment=no', '--unit=breeze-release-ready-alpha',
               '-p', 'MemoryMax=' + os.environ.get('RELEASE_READY_MEMORY', '6G'),
               '-p', 'MemorySwapMax=0', '-p', 'CPUQuota=' + os.environ.get('RELEASE_READY_CPU', '200%'),
               '-p', 'AllowedCPUs=' + cpus, '-p', 'TasksMax=1024',
               'sh', '-c', lease, 'breeze-ci-lease', 'taskset', '-c', cpus, 'python3', '-c', setup,
               json.dumps(environment), *sys.argv[1:]]
    status = run_candidate(command, commit, base)
    if status:
        return status
    if not sys.argv[1:]:
        stamp_path = 'Projects/waozixyz/apps/breeze/' + output + '/stamp.json'
        stamp = remote('cat "$HOME"/' + shlex.quote(stamp_path), capture_output=True).stdout
        record_stamp(stamp, output, commit)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
