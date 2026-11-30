"""Copy immutable, hash-pinned content without compiler or voice tooling."""
from hashlib import sha256
import json
from pathlib import Path
import shutil

from practice_media import MEDIA

ROOT = Path(__file__).resolve().parents[1]


def checked_file(root, row):
    relative = Path(row['path'])
    if relative.is_absolute() or '..' in relative.parts:
        raise ValueError('invalid prepared content path')
    source = root / relative
    if source.stat().st_size != row['size']:
        raise ValueError(f'prepared content size differs: {relative}')
    digest = sha256()
    with source.open('rb') as stream:
        for block in iter(lambda: stream.read(65536), b''):
            digest.update(block)
    if digest.hexdigest() != row['sha256']:
        raise ValueError(f'prepared content hash differs: {relative}')
    return source


def stage(assets_root, output=None, prepared=None):
    prepared = Path(prepared) if prepared else MEDIA / 'prepared'
    manifest = json.loads((prepared / 'manifest.json').read_text())
    if manifest['schema'] != 1:
        raise ValueError('unsupported prepared content manifest')
    files = {row['path']: checked_file(prepared, row) for row in manifest['files']}
    for destination, source in manifest['install'].items():
        relative = Path(destination)
        if relative.is_absolute() or '..' in relative.parts or not destination.startswith('assets/practices/'):
            raise ValueError('invalid prepared content destination')
        target = Path(assets_root) / 'practices' / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(files[source], target)
    output = Path(output) if output else ROOT / 'build/practice-content'
    output.mkdir(parents=True, exist_ok=True)
    for row in manifest['files']:
        if row['path'].startswith('packs/'):
            shutil.copyfile(files[row['path']], output / Path(row['path']).name)
    print(f"Packaged {len(files)} pinned practice content files")
