#!/usr/bin/env python3
"""Pin Breeze to one Ziran SDK commit and the given app commits.

Usage: release/pin-sdk.py ZIRAN_COMMIT [waozi/NAME=COMMIT ...]

Every ziran/* dependency becomes the SDK commit's own module gitlink, so the
packages and the SDK that release/source.sh builds are one state. waozi/*
dependencies named on the command line move to that commit; the others keep
their pin. release/source.sh names the SDK commit. Then run `ziran update`,
`ziran check app.tsx` and a build; source.sh runs release/check-lock.py.
"""
from pathlib import Path
import re
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
if len(sys.argv) < 2:
    raise SystemExit(__doc__)
sdk_repo = (root / '../../ziran/ziran').resolve()
sdk = subprocess.check_output(['git', '-C', sdk_repo, 'rev-parse', sys.argv[1] + '^{commit}'],
                              text=True).strip()
links = {}
for line in subprocess.check_output(['git', '-C', sdk_repo, 'ls-tree', sdk, 'modules/'],
                                    text=True).splitlines():
    mode, kind, commit, path = line.split(None, 3)
    if kind == 'commit':
        links['ziran/' + path.split('/', 1)[1]] = commit
apps = {}
for arg in sys.argv[2:]:
    name, _, commit = arg.partition('=')
    if not name.startswith('waozi/') or not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise SystemExit('expected waozi/NAME=<40-hex commit>, got ' + arg)
    apps[name] = commit

manifest = root / 'ziran.toml'
text = manifest.read_text()
start = text.index('[dependencies]\n')
end = text.find('\n[', start + 1)
end = len(text) if end < 0 else end + 1
lines, missing, seen = [], [], set()
for line in text[start:end].splitlines():
    match = re.match(r'^"([^"]+)" = "([0-9a-f]{40})"$', line)
    if match:
        name = match.group(1)
        seen.add(name)
        if name.startswith('ziran/'):
            if name not in links:
                missing.append(name)
            else:
                line = '"%s" = "%s"' % (name, links[name])
        elif name in apps:
            line = '"%s" = "%s"' % (name, apps[name])
    lines.append(line)
if missing:
    raise SystemExit('SDK %s has no module for: %s' % (sdk[:9], ', '.join(missing)))
unknown = sorted(set(apps) - seen)
if unknown:
    raise SystemExit('not a Breeze dependency: ' + ', '.join(unknown))
manifest.write_text(text[:start] + '\n'.join(lines) + '\n' + text[end:])

source = root / 'release/source.sh'
script = source.read_text()
script, count = re.subn(r'^revision=[0-9a-f]{40}$', 'revision=' + sdk, script, flags=re.M)
if count != 1:
    raise SystemExit('release/source.sh: expected one revision= line')
source.write_text(script)
print('pinned Breeze to ziran %s; now run: ziran update' % sdk[:9])
