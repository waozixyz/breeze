#!/usr/bin/env python3
"""Prepare content outside builds, after running the separate voice scripts.

Use --from-bundle to freeze an existing build's exact catalog and packs.
Output belongs in the writable Practices checkout's prepared/ directory.
Commit and publish the result before updating the consuming package pin.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

from practice_content import CATALOG, bundle_assets, prepare

ROOT = Path(__file__).resolve().parents[1]


def snapshot(assets, packs, output):
    if output.exists():
        raise ValueError('snapshot output must not already exist')
    catalog = json.loads(assets[CATALOG])
    rows = catalog['packs'] + [dict(practice='guide', **row) for row in catalog.get('guide', [])]
    config = json.loads((ROOT / 'apps/practice/content.json').read_text())
    install = {CATALOG: 'assets/catalog.json'}
    content = {'assets/catalog.json': assets[CATALOG]}
    for row in rows:
        name = '.'.join(filter(None, [row['practice'], row['language'], row.get('voice', '')])) + '.zx'
        data = (packs / name).read_bytes()
        if len(data) != row['size'] or sha256(data).hexdigest() != row['sha256']:
            raise ValueError(f'prepared pack differs from catalog: {name}')
        content['packs/' + name] = data
        folder = None
        if not row['language']:
            if row['practice'] in config['default']:
                folder = 'default'
            elif row['practice'] in config.get('shipped', []):
                folder = 'shipped'
        elif row['practice'] in config.get('default_narration', []):
            folder = 'default'
        if folder:
            install[f'assets/practices/{folder}/{name}'] = 'packs/' + name
    for name, data in assets.items():
        if name.startswith('assets/practices/taichi-preview/'):
            source = 'assets/' + name.removeprefix('assets/practices/')
            content[source] = data
            install[name] = source
    output.mkdir(parents=True)
    files = []
    for name, data in sorted(content.items()):
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        files.append(dict(path=name, sha256=sha256(data).hexdigest(), size=len(data)))
    (output / 'manifest.json').write_text(json.dumps(dict(schema=1, files=files, install=install), indent=2) + '\n')
    print(f'Pinned {len(rows)} packs and {len(install)} installed resources')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compiler', type=Path, default=ROOT / 'build/packages/ziran/build/bin/ziran')
    parser.add_argument('--from-bundle', type=Path)
    parser.add_argument('--packs', type=Path, default=ROOT / 'build/practice-content')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.is_relative_to(Path.home() / '.cache/ziran'):
        parser.error('output must be a writable media checkout, never a package cache')
    if args.from_bundle:
        data = args.from_bundle.read_bytes()
        assets = bundle_assets(data, maximum=len(data))
    else:
        subprocess.run(['python3', str(ROOT / 'scripts/prepare-package-assets.py'), '--prepare-content'], check=True)
        prepare(args.compiler.resolve())
        base = ROOT / 'build/package-assets/practices'
        assets = {p.relative_to(base).as_posix(): p.read_bytes() for p in base.rglob('*') if p.is_file()}
    snapshot(assets, args.packs, output)


if __name__ == '__main__':
    main()
