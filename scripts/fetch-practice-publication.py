#!/usr/bin/env python3
"""Fetch committed content and the pinned signing API for content-only CI."""
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
lock = json.loads((ROOT / 'ziran.lock').read_text())
practices = next(p for p in lock['packages'] if p['name'].lower() == 'practices')
revision = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] else practices['commit']
if not re.fullmatch('[0-9a-f]{40}', revision):
    raise SystemExit('content source must be an exact Practices commit')


def fetch(url, target, maximum):
    request = urllib.request.Request(url, headers={'User-Agent': 'Breeze-content-publisher/1'})
    target.parent.mkdir(parents=True, exist_ok=True)
    size = 0
    with urllib.request.urlopen(request, timeout=60) as response, target.open('wb') as output:
        for block in iter(lambda: response.read(65536), b''):
            size += len(block)
            if size > maximum:
                raise ValueError('content exceeds declared size')
            output.write(block)


base = 'https://git.waozi.xyz/waozi/practices/raw/commit/' + revision + '/prepared/'
output = ROOT / 'build/content-publication'
fetch(base + 'manifest.json', output / 'manifest.json', 4 * 1024 * 1024)
manifest = json.loads((output / 'manifest.json').read_text())
for row in manifest['files']:
    name = row['path']
    if name != 'assets/catalog.json' and not re.fullmatch(r'packs/[a-z_]+(?:\.[a-z]+){0,2}\.zx', name):
        continue
    target = output / name
    fetch(base + name, target, row['size'])
    with target.open('rb') as source:
        digest = sha256()
        for block in iter(lambda: source.read(65536), b''):
            digest.update(block)
    if target.stat().st_size != row['size'] or digest.hexdigest() != row['sha256']:
        raise ValueError('content differs from committed manifest: ' + name)
apps = next(p for p in lock['packages'] if p['name'].lower() == 'apps')
if apps['url'] != 'https://git.waozi.xyz/waozi/apps.git':
    raise ValueError('unexpected release API origin')
fetch('https://git.waozi.xyz/waozi/apps/raw/commit/' + apps['commit'] + '/scripts/node_release.py',
      ROOT / 'build/content-publication-api/node_release.py', 1024 * 1024)
print('Fetched prepared content from Practices commit ' + revision)
