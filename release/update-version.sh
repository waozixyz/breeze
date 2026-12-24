#!/bin/sh
# Take the newest dated changelog version; a new one gets the next Android code.
set -eu
cd "$(dirname "$0")/.."
case ${1:-} in
    --check-host) python3 -B release/check-host.py ;;
    '') ;;
    *) echo 'Usage: release/update-version.sh [--check-host]' >&2; exit 2 ;;
esac
python3 - <<'PY'
import pathlib, re
name = re.search(r'^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$', pathlib.Path('CHANGELOG.md').read_text(encoding='utf-8'), re.M)
if not name:
    raise SystemExit('Expected a dated release in CHANGELOG.md')
name = name[1]
file = pathlib.Path('android/version.properties')
old = dict(line.split('=', 1) for line in file.read_text(encoding='utf-8').splitlines())
code = int(old['versionCode'])
number = lambda version: tuple(map(int, version.split('.')))
if number(name) < number(old['versionName']):
    raise SystemExit(f"{name} is older than the released {old['versionName']}")
if name != old['versionName']:
    code += 1
file.write_text(f'versionName={name}\nversionCode={code}\n', encoding='utf-8', newline='\n')
pathlib.Path("src/version.txt").write_text(name + "\n", encoding="utf-8")
print(name, code)
PY
