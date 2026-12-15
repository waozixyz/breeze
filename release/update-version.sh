#!/bin/sh
# Continue the Android version sequence from the last Gradle release.
set -eu
cd "$(dirname "$0")/.."
python3 - <<'PY'
import pathlib, re
root = pathlib.Path('.')
versions = re.findall(r'^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$', (root / 'CHANGELOG.md').read_text(encoding='utf-8'), re.M)
name = versions[0]
code = 201 + versions.index('2.1.64')
if len(set(versions)) != len(versions) or code <= 201:
    raise SystemExit('Expected a new dated release after 2.1.64')
file = root / 'android/version.properties'
if file.exists():
    old = dict(line.split('=', 1) for line in file.read_text(encoding='utf-8').splitlines())
    if code < int(old['versionCode']) or (code == int(old['versionCode']) and name != old['versionName']):
        raise SystemExit('Cannot reuse or decrease the Android version code')
file.write_text(f'versionName={name}\nversionCode={code}\n', encoding='utf-8', newline='\n')
print(name, code)
PY
