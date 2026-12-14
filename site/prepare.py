"""Assemble a website update while keeping the current app distribution intact."""

import argparse
import hashlib
import re
import shutil
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('published', type=Path, help='verified production Pages snapshot')
    parser.add_argument('output', type=Path, help='new directory outside the checkout')
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    published, output = args.published.resolve(), args.output.resolve()
    if output.is_relative_to(source.parent) or output.is_relative_to(published):
        parser.error('Choose an output directory outside the checkout and the snapshot.')

    # The website can move ahead of the app. Keep the actual released APK link.
    apk = re.search(
        r'href="https://github\.com/waozixyz/breeze/releases/download/v([\d.]+)/'
        r'([\w.-]+\.apk)"[^>]*>([\w -]+)</a>',
        (published / 'index.html').read_text(),
    )
    if not apk:
        parser.error('Cannot identify the released APK in the published homepage.')
    version, asset, label = apk.groups()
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
        'android_apk_label': label,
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
