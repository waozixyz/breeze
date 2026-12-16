"""The complete Inner Breeze download catalog. Keep historical file names stable."""
from hashlib import file_digest
import json
from pathlib import Path
import re


def channels(version):
    items = {
        'windows': 'inbe-windows.zip',
        'windows-setup': f'inbe-windows-setup-{version}.exe',
        'android': f'inbe-{version}.apk',
        'android-gplay-bundle': f'inbe-{version}-gplay.aab',
        'chrome': 'inbe-chrome-web-store.zip',
        'firefox': 'inbe-firefox-addons.zip',
        'web': 'inbe-web.zip',
        'zx': 'inbe.zx',
    }
    for variant in ('arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64', 'fdroid', 'gplay'):
        items['android-' + variant] = f'inbe-{version}-{variant}.apk'
    for arch, deb in [('x86_64', 'amd64'), ('aarch64', 'arm64')]:
        items['appimage-' + deb] = f'inbe-linux-{arch}.AppImage'
        items['deb-' + deb] = f'inbe_{version}_{deb}.deb'
        items['snap-' + deb] = f'inbe_{version}_{arch}.snap'
        items['flatpak-' + deb] = f'inbe-{version}-{arch}.flatpak'
        items['rpm-' + deb] = f'inbe-{version}-1.{arch}.rpm'
    return items


def digest(path):
    with path.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def assemble(folder, changelog):
    entry = re.search(r'^## \[([\d.]+)\] - (\d{4}-\d\d-\d\d)\n(.*?)(?=\n## |\Z)', changelog, re.M | re.S)
    version, date, notes = entry.groups()
    catalog = channels(version)
    actual = {p.name for p in folder.iterdir() if p.is_file() and p.stat().st_size}
    if actual != set(catalog.values()):
        raise ValueError(f'Incomplete or unexpected release files: {actual ^ set(catalog.values())}')
    with (folder / 'inbe.zx').open('rb') as image:
        if image.read(8) != b'ZX04\x04\x00\x00\x00':
            raise ValueError('Expected a ZX04 image')
    base = 'https://github.com/waozixyz/breeze/releases/'
    assets = {}
    for key, name in catalog.items():
        assets[key] = {'url': f'{base}download/v{version}/{name}', 'sha256': digest(folder / name),
                       'size': (folder / name).stat().st_size}
    # Earlier desktop clients read this key for the x86-64 RPM.
    assets['rpm-rpm'] = assets['rpm-amd64']
    appcast = {'version': version, 'date': date, 'notes': notes.strip(),
               'notes_url': f'{base}tag/v{version}', 'channels': assets}
    (folder / 'appcast.json').write_text(json.dumps(appcast, indent=2) + '\n')
    return {p.name: digest(p) for p in sorted(folder.iterdir())}


if __name__ == '__main__':
    sums = assemble(Path('dist'), Path('CHANGELOG.md').read_text())
    Path('assets.sha256').write_text(''.join(f'{checksum}  {name}\n' for name, checksum in sums.items()))
