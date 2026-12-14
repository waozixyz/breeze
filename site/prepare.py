"""Assemble a website update while keeping the current app distribution intact."""

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path
from urllib.request import urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('published', type=Path, help='verified production Pages snapshot')
    parser.add_argument('output', type=Path, help='new directory outside the checkout')
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    published, output = args.published.resolve(), args.output.resolve()
    if output.is_relative_to(source.parent) or output.is_relative_to(published):
        parser.error('Choose an output directory outside the checkout and the snapshot.')

    # Android, desktop and extension releases can ship independently.
    homepage = (published / 'index.html').read_text()
    def existing_version(prefix):
        match = re.search(r'/releases/download/v([\d.]+)/' + prefix, homepage)
        if not match:
            parser.error(f'Missing published download for {prefix}')
        return match[1]

    android = source.parent / 'android'
    version = dict(line.split('=') for line in (android / 'version.properties').read_text().splitlines())['versionName']
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        parser.error('Invalid Android version')
    asset = f'inbe-{version}.apk'
    digest, = [line.split()[0] for line in (android / 'signed.sha256').read_text().splitlines()
               if line.endswith('  ' + asset)]
    with urlopen(f'https://api.github.com/repos/waozixyz/breeze/releases/tags/v{version}', timeout=30) as response:
        release = json.load(response)
    if release['draft'] or release['prerelease'] or not any(
            item['name'] == asset and item['digest'] == 'sha256:' + digest for item in release['assets']):
        parser.error('Published Android APK does not match the signed release')
    desktop = existing_version('inbe-windows-setup-')
    if existing_version('inbe-linux-') != desktop:
        parser.error('Desktop downloads have different release versions')
    extension = existing_version('inbe-firefox-')
    output.mkdir()
    shutil.copytree(source / 'static', output, dirs_exist_ok=True)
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
        'android_apk_asset': asset,
        'android_apk_label': 'Download APK',
        'desktop_version': desktop,
        'extension_version': extension,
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
    print(f'Prepared {output} with app version {version}')


if __name__ == '__main__':
    main()
