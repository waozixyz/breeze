"""Assemble a website update while keeping the current app distribution intact."""

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'release'))
from assets import channels, digest as file_digest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('published', type=Path, help='verified production Pages snapshot')
    parser.add_argument('output', type=Path, help='new directory outside the checkout')
    parser.add_argument('--web', type=Path, help='Install the signed-off inbe-web.zip from this release')
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    published, output = args.published.resolve(), args.output.resolve()
    if output.is_relative_to(source.parent) or output.is_relative_to(published):
        parser.error('Choose an output directory outside the checkout and the snapshot.')

    with urlopen('https://api.github.com/repos/waozixyz/breeze/releases/latest', timeout=30) as response:
        release = json.load(response)
    tag = release['tag_name']
    if release['draft'] or release['prerelease'] or not re.fullmatch(r'v\d+\.\d+\.\d+', tag):
        parser.error('Expected a stable release')
    version = tag[1:]
    expected = set(channels(version).values()) | {'appcast.json'}
    sums = {name: checksum for checksum, name in (line.split() for line in
            (source.parent / 'release/assets.sha256').read_text().splitlines())}
    if expected != sums.keys():
        parser.error('Latest release differs from the reviewed release catalog')
    base = f'https://github.com/waozixyz/breeze/releases/download/{tag}/'
    valid = {item['name'] for item in release['assets'] if item['state'] == 'uploaded'
             and item['size'] > 0 and item['browser_download_url'] == base + item['name']
             and item['digest'] == 'sha256:' + sums.get(item['name'], '')}
    if expected - valid:
        parser.error('Missing or changed release downloads: ' + ', '.join(sorted(expected - valid)))
    if args.web and file_digest(args.web) != sums['inbe-web.zip']:
        parser.error('Web app does not match the release')
    output.mkdir()
    shutil.copytree(source / 'static', output, dirs_exist_ok=True)
    # Give share cards a fresh URL while keeping older og.jpg links working.
    shutil.copyfile(output / 'og.jpg', output / 'inner-breeze-share.jpg')
    shutil.copyfile(source / 'index.html', output / 'index.html')
    for name in ('css', 'themes'):
        shutil.copytree(source / name, output / name)

    digest = hashlib.sha256()
    for path in sorted(output.rglob('*')):
        if path.is_file():
            digest.update(path.relative_to(output).as_posix().encode())
            digest.update(path.read_bytes())
    values = {
        'asset_version': digest.hexdigest()[:16],
        'version': version,
        'android_apk_asset': f'inbe-{version}.apk',
        'android_apk_label': 'Download APK',
        'app_host': 'innerbreeze.org',
    }
    for path in [*output.rglob('*.html'), output / 'manifest.json', output / '_worker.js']:
        text = path.read_text()
        for key, value in values.items():
            text = text.replace('${' + key + '}', value)
        path.write_text(text)
    (output / 'legacy-converter').mkdir()
    shutil.copyfile(output / 'legacy-converter.html', output / 'legacy-converter/index.html')

    for name in ('build/web', 'build/telegram', 'apt', 'site-icons', 'web-assets'):
        shutil.copytree(published / name, output / name)
    for name in ('style.css', 'theme.css'):
        shutil.copyfile(published / name, output / name)
    homepage = (output / 'index.html').read_text()
    for link in re.findall(r'href="(https://github.com/waozixyz/breeze/releases/download/[^" ]+)"', homepage):
        if not link.startswith(base) or link[len(base):] not in valid:
            parser.error('Unverified download: ' + link)
    if args.web:
        # Preserve the origin-bound legacy export and its dependencies.
        for path in (output / 'build/web').glob('app-*'):
            if path.is_dir() and re.fullmatch(r'app-[a-f0-9]{16}', path.name):
                shutil.rmtree(path)
        with ZipFile(args.web) as archive:
            for name in archive.namelist():
                if not name.startswith(('build/web/', 'site-icons/')) or '..' in Path(name).parts:
                    parser.error('Unexpected web archive path')
                archive.extract(name, output)
        web = output / 'build/web'
        runtime = 'app-' + (web / 'source-build.txt').read_text().strip()
        if runtime not in (web / 'index.html').read_text() or not (web / runtime / 'index.js').is_file():
            parser.error('Invalid web runtime')
    print(f'Prepared {output} with app version {version}')


if __name__ == '__main__':
    main()
