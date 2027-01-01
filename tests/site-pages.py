"""Check a freshly assembled Inner Breeze Pages directory before deployment."""

import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from PIL import Image


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.meta = {}
        self.base = None
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'base':
            self.base = attrs['href']
            return
        if tag == 'meta':
            name = attrs.get('name') or attrs.get('property')
            if name:
                assert name not in self.meta, name
                self.meta[name] = attrs.get('content')
        for key in ('href', 'src'):
            if key in attrs:
                self.links.append(attrs[key])


def check(root):
    files = {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    assert {name for name in files if '/' not in name} == {
        '404.html', 'index.html', 'delete-account.html', 'privacy.html', 'radio.html',
        'inner-breeze-share.jpg', 'robots.txt', 'sitemap.xml', 'manifest.json', '_worker.js'}
    assert not any(name.startswith(('apt/', 'web-assets/', 'legacy-', 'assets-sqljs-', 'themes/'))
                   for name in files)
    web = root / 'build/web'
    runtime = (web / 'source-build.txt').read_text().strip()
    assert re.fullmatch('[0-9a-f]{16}', runtime)
    prefix = f'build/web/app-{runtime}/'
    assert Page(web / 'index.html').base == '/' + prefix
    expected = {'build/web/' + n for n in ('source-build.txt', 'source-build.sha256',
                                           'index.html', 'webmanifest.json')}
    for line in (web / 'source-build.sha256').read_text().splitlines():
        checksum, name = line.split('  ', 1)
        expected.add(prefix + name)
        with (root / (prefix + name)).open('rb') as stream:
            assert hashlib.file_digest(stream, 'sha256').hexdigest() == checksum, name
    assert {n for n in files if n.startswith('build/')} == expected
    assert {prefix + n for n in ('index.js', 'index.wasm', 'index-web.zx.gz.000')} <= expected
    worker = (root / '_worker.js').read_text()
    routes = set(json.loads(re.search(r'^const published = new Set\((.+)\);', worker)[1]))
    assert {'/' + f for f in files if f != '_worker.js'} <= routes
    assert {'/', '/build/web', '/build/web/', '/privacy', '/delete-account/', '/radio'} <= routes
    assert not {'/_worker.js', '/build/web/legacy-export', '/og.jpg', '/apt/inbe.sources'} & routes
    for path in root.rglob('*.html'):
        assert '${asset_version}' not in path.read_text(), path
        for link in Page(path).links:
            url = urlsplit(link)
            if url.netloc and url.netloc != 'innerbreeze.org' or not url.path.startswith('/'):
                continue
            name = url.path.lstrip('/')
            assert {name, name + '.html', name + 'index.html'} & files, (path, link)
    for icon in json.loads((root / 'manifest.json').read_text())['icons']:
        assert urlsplit(icon['src']).path.lstrip('/') in files
    meta = Page(root / 'index.html').meta
    assert meta['og:url'] == 'https://innerbreeze.org/'
    assert meta['twitter:site'] == '@InnerBreezeApp' and meta['twitter:card'] == 'summary_large_image'
    for name in ('title', 'description', 'image', 'image:alt'):
        assert meta['twitter:' + name] == meta['og:' + name]
    assert re.fullmatch(r'https://innerbreeze\.org/inner-breeze-share\.jpg\?v=[0-9a-f]{16}', meta['og:image'])
    image = root / 'inner-breeze-share.jpg'
    assert image.stat().st_size < 1_000_000
    with Image.open(image) as card:
        assert card.format == 'JPEG' and card.size == (1200, 630)
        assert card.size == (int(meta['og:image:width']), int(meta['og:image:height']))
        card.verify()
    print(f'{len(files)} website files, only runtime {runtime}, all local page links and share card verified')


if __name__ == '__main__':
    check(Path(sys.argv[1]))
