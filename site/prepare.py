"""Build the public website from the current site and verified web release."""

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'release'))
from assets import channels, digest as file_digest


def install_web(archive, output):
    """Accept one complete runtime with exactly the files its manifest names."""
    version = archive.read('build/web/source-build.txt').decode().strip()
    if not re.fullmatch(r'[0-9a-f]{16}', version):
        raise ValueError('Invalid web runtime identifier')
    runtime = f'build/web/app-{version}/'
    if runtime.encode() not in archive.read('build/web/index.html'):
        raise ValueError('Web page references a different runtime')
    required = {'build/web/' + name for name in
                ('index.html', 'source-build.txt', 'source-build.sha256', 'webmanifest.json')}
    required.update('site-icons/' + name for name in
                    ('favicon-32x32.png', 'icon-192x192.png', 'icon-512x512.png'))
    for line in archive.read('build/web/source-build.sha256').decode().splitlines():
        checksum, name = line.split('  ', 1)
        if not re.fullmatch(r'[a-zA-Z0-9_.-]+(?:/[a-zA-Z0-9_.-]+)*', name) or '..' in Path(name).parts:
            raise ValueError('Invalid runtime file name')
        if hashlib.sha256(archive.read(runtime + name)).hexdigest() != checksum:
            raise ValueError('Changed web asset: ' + name)
        required.add(runtime + name)
    files = [item.filename for item in archive.infolist() if not item.is_dir()]
    if (len(files) != len(required) or set(files) != required or
            not all(runtime + name in required for name in ('index.js', 'index.wasm', 'index-web.zx.gz.000'))):
        raise ValueError('Unexpected or missing files in web release')
    output.mkdir()
    archive.extractall(output, members=files)


def prepare_worker(output):
    # Pages can still return a cached asset after it disappears from a deploy.
    # Limit asset lookups to this build and its clean HTML URLs.
    worker = output / '_worker.js'
    routes = set()
    for path in output.rglob('*'):
        if not path.is_file() or path == worker:
            continue
        route = '/' + path.relative_to(output).as_posix()
        routes.add(route)
        if route.endswith('.html'):
            clean = route.removesuffix('.html')
            routes.update((clean, clean + '/'))
            if clean.endswith('/index'):
                directory = clean.removesuffix('index')
                routes.update((directory, directory.rstrip('/') or '/'))
    prelude = (f'const published = new Set({json.dumps(sorted(routes))});\n'
               f'const notFound = {json.dumps((output / "404.html").read_text())};\n')
    worker.write_text(prelude + worker.read_text())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='new directory outside the checkout')
    parser.add_argument('--web', type=Path, help='Use a local copy of this release’s verified inbe-web.zip')
    args = parser.parse_args()
    source = Path(__file__).resolve().parent
    output = args.output.resolve()
    if output.is_relative_to(source.parent) or output.exists():
        parser.error('Choose a new output directory outside the checkout.')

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
    with TemporaryDirectory() as temp:
        package = args.web or Path(temp) / 'inbe-web.zip'
        if not args.web:
            with urlopen(base + package.name, timeout=120) as response, package.open('wb') as dest:
                shutil.copyfileobj(response, dest)
        if file_digest(package) != sums['inbe-web.zip']:
            parser.error('Web app does not match the release')
        with ZipFile(package) as archive:
            install_web(archive, output)

    # Name each public file so adding a source file cannot publish it by accident.
    for name in ('index.html', 'css/home.css', 'css/landing.css'):
        (output / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / name, output / name)
    for name in ('404.html', 'delete-account.html', 'delete-account/index.html',
                 'privacy.html', 'radio.html', 'robots.txt', 'sitemap.xml', 'manifest.json',
                 '_worker.js', 'inner-breeze-share.jpg', 'images/logo.png', 'icons/mark.png',
                 'images/screens/practice.webp', 'images/screens/sun-salutation.webp',
                 'images/screens/customize.webp', 'images/screens/results.png',
                 'images/screens/lumi.webp', 'images/screens/habits.webp',
                 'assets/bloom/flower.js', 'assets/bloom/home.js',
                 'assets/editorial/Manrope-LICENSE.txt', 'assets/editorial/Newsreader-LICENSE.txt',
                 'assets/editorial/lotus.svg', 'assets/editorial/manrope.woff2',
                 'assets/editorial/newsreader.woff2', 'assets/editorial/shared.css',
                 'assets/fonts/BricolageGrotesque-OFL.txt', 'assets/fonts/bricolage-grotesque.woff2',
                 'assets/radio/LICENSE-THREE.txt', 'assets/radio/radio.css', 'assets/radio/radio.js',
                 'assets/radio/three-r187.module.js', 'assets/radio/three.core.js'):
        (output / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / 'static' / name, output / name)
    digest = hashlib.sha256()
    for path in sorted(output.rglob('*')):
        if path.is_file() and path.relative_to(output).parts[0] != 'build':
            digest.update(path.relative_to(output).as_posix().encode())
            digest.update(path.read_bytes())
    values = {
        'asset_version': digest.hexdigest()[:16],
        'version': version,
        'android_apk_asset': f'inbe-{version}.apk',
        'android_apk_label': 'Download APK',
    }
    for path in [*output.glob('*.html'), output / 'delete-account/index.html', output / 'manifest.json']:
        text = path.read_text()
        for key, value in values.items():
            text = text.replace('${' + key + '}', value)
        path.write_text(text)
    prepare_worker(output)
    homepage = (output / 'index.html').read_text()
    for link in re.findall(r'href="(https://github.com/waozixyz/breeze/releases/download/[^" ]+)"', homepage):
        if not link.startswith(base) or link[len(base):] not in valid:
            parser.error('Unverified download: ' + link)
    print(f'Prepared {output} with app version {version}')


if __name__ == '__main__':
    main()
