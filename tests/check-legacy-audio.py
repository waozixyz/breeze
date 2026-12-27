"""Linux service test for the old audio directory.

Build tests/legacy-audio.test.tsx --target native -o build/legacy-audio, then
../../ziran/ziran/tools/private-app python3 tests/check-legacy-audio.py build/legacy-audio
"""
import hashlib
import json
import os
from pathlib import Path
import select
import stat
import subprocess
import sys
import time


binary = Path(sys.argv[1]).resolve()
base = Path(os.environ['XDG_DATA_HOME'])
assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
old = base / 'inbe' / 'audio'
(base / 'inbe').mkdir(parents=True, exist_ok=True)
(base / 'inbe' / 'inbe.db').touch()
for kind, items in {
    'music': [('custom-01.wav', b'MUSIC'), ('custom-02.ogg', b'OGG DATA')],
    'sounds': [('custom-01.wav', b'SOUND')],
}.items():
    folder = old / kind
    folder.mkdir(parents=True, exist_ok=True)
    for name, data in items:
        (folder / name).write_bytes(data)
    (folder / 'custom-03.txt').write_bytes(b'ignored')
    (folder / 'nested').mkdir(exist_ok=True)
    (folder / 'nested' / 'custom-04.wav').write_bytes(b'nested')
    (folder / 'custom-09.wav').symlink_to(folder / 'custom-01.wav')


def line(process):
    until = time.monotonic() + 15
    pending = b''
    while time.monotonic() < until:
        ready = select.select([process.stdout], [], [], .2)[0]
        if ready:
            chunk = os.read(process.stdout.fileno(), 16384)
            if not chunk:
                break
            pending += chunk
            while b'\n' in pending:
                answer, pending = pending.split(b'\n', 1)
                if answer.startswith(b'AUDIO '):
                    return json.loads(answer[6:])
                if answer:
                    print(answer.decode(errors='replace'), flush=True)
    raise AssertionError('service output missing')


process = subprocess.Popen(
    ['stdbuf', '-oL', binary], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    text=False)
try:
    result = line(process)
finally:
    process.terminate()
    try:
        process.wait(timeout=3)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()

assert result['music'] == 'custom-01.wav 5\ncustom-02.ogg 8', result['music']
assert result['sounds'] == 'custom-01.wav 5', result['sounds']
assert result['invalidKind'] == 'failed', result['invalidKind']
assert result['missingHash'] == 'missing', result['missingHash']
assert result['badHashName'] == 'failed', result['badHashName']
assert result['badCopyKind'] == 'failed', result['badCopyKind']
assert result['outsideCopy'] == 'failed', result['outsideCopy']
assert result['musicRoot'].startswith(str(base) + '/ziran/libraries/'), result

hashes = {
    'custom-01.wav': hashlib.sha256(b'MUSIC').hexdigest(),
    'custom-02.ogg': hashlib.sha256(b'OGG DATA').hexdigest(),
}
assert result['musicHash1'] == hashes['custom-01.wav'], result['musicHash1']
assert result['musicHash2'] == hashes['custom-02.ogg'], result['musicHash2']
assert result['copy1'] == hashes['custom-01.wav'], result['copy1']
assert result['copyRepeat'] == 'failed', result['copyRepeat']
assert result['copySymlink'] == 'failed', result['copySymlink']

copied = Path(result['musicRoot']) / 'fixture-1'
assert copied.read_bytes() == b'MUSIC'
assert stat.S_IMODE(copied.stat().st_mode) == 0o600, oct(copied.stat().st_mode)
assert not (Path(result['musicRoot']) / 'fixture-9').exists()
print('PASS legacy audio service list, hash, copy and safety')
