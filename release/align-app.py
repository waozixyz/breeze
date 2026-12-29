#!/usr/bin/env python3
"""Align one app package's exact pins with Breeze's ziran.toml.

Usage: release/align-app.py ../NAME

Every exact (40-hex) dependency pin in the app's zx-package.json and its
ziran.toml [dependencies] that Breeze also pins becomes Breeze's commit, so
`ziran update` in Breeze resolves one commit per package. A ziran/* module that
only the app pins becomes the module of Breeze's SDK commit. "latest" stays.
Then run `ziran update` and the app's tests in that app, commit and push.
"""
import json
from pathlib import Path
import re
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2:
    raise SystemExit(__doc__)
app = Path(sys.argv[1]).resolve()


def dependencies(text):
    start = text.index('[dependencies]\n')
    end = text.find('\n[', start + 1)
    return start, len(text) if end < 0 else end + 1


text = (root / 'ziran.toml').read_text()
start, end = dependencies(text)
pins = dict(re.findall(r'^"([^"]+)" = "([0-9a-f]{40})"$', text[start:end], re.M))
revision = re.search(r'^revision=([0-9a-f]{40})$', (root / 'release/source.sh').read_text(), re.M)[1]
for line in subprocess.check_output(['git', '-C', root / '../../ziran/ziran', 'ls-tree', revision, 'modules/'],
                                    text=True).splitlines():
    _, kind, commit, path = line.split(None, 3)
    if kind == 'commit':
        pins.setdefault('ziran/' + path.split('/', 1)[1], commit)
pinned = re.compile(r'[0-9a-f]{40}')
changed = []

descriptor = app / 'zx-package.json'
data = json.loads(descriptor.read_text())
for name, commit in data.get('dependencies', {}).items():
    if pinned.fullmatch(commit) and name in pins and pins[name] != commit:
        data['dependencies'][name] = pins[name]
        changed.append(name)
descriptor.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')

manifest = app / 'ziran.toml'
text = manifest.read_text()
start, end = dependencies(text)


def repin(match):
    name, commit = match.groups()
    if name in pins and pins[name] != commit:
        changed.append(name)
        return '"%s" = "%s"' % (name, pins[name])
    return match.group(0)


body = re.sub(r'^"([^"]+)" = "([0-9a-f]{40})"$', repin, text[start:end], flags=re.M)
manifest.write_text(text[:start] + body + text[end:])
print('%s: aligned %s' % (app.name, ', '.join(sorted(set(changed))) or 'nothing'))
