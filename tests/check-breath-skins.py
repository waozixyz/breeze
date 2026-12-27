"""Check that Breeze builds and tests the same Practice renderer it pins."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import tomllib

root = Path(__file__).resolve().parents[1]
name = 'waozi/practice'
manifest = tomllib.loads((root / 'ziran.toml').read_text())
lock = json.loads((root / 'ziran.lock').read_text())
package = lock['packages'][name]
assert manifest['dependencies'][name] == lock['dependencies'][name] == package['commit']
practice = root / package['source']
for path in ('content/banner.c', 'content/breath_circle.h', 'content/breath_skins.h',
             'runners/breath-circle.tsx', 'skins.ts', 'tests/breath-circle.c'):
    digest = hashlib.sha256((practice / path).read_bytes()).hexdigest()
    assert digest == package['files'][path], f'Breeze pin differs from local Practice in {path}'

with tempfile.TemporaryDirectory() as work:
    test = Path(work) / 'breath-circle'
    subprocess.run(['cc', '-std=c99', '-O2', practice / 'tests/breath-circle.c',
                    '-lm', '-o', test], check=True)
    subprocess.run([test], check=True)
print('PASS Breeze breathing skins at', package['commit'])
