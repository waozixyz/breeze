"""Package a verified Pages runtime as a self-contained Manifest V3 app."""
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

source = Path(__file__).resolve().parent
root = source.parent
web = Path(sys.argv[1]) / 'build/web'
version = dict(line.split('=') for line in (root / 'android/version.properties').read_text().splitlines())['versionName']
runtime = (web / 'source-build.txt').read_text().strip()
if not re.fullmatch('[0-9a-f]{16}', runtime) or not re.fullmatch(r'\d+\.\d+\.\d+', version):
    raise ValueError('Invalid build identifier')
app = web / f'app-{runtime}'
checksums = (web / 'source-build.sha256').read_text().splitlines()
expected = {path.relative_to(app).as_posix() for path in app.rglob('*') if path.is_file()}
files = {}
for line in checksums:
    digest, name = line.split('  ')
    expected.remove(name)
    data = (app / name).read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f'Changed web asset: {name}')
    if b"account.waozi.xyz/share.js" in data:
        raise ValueError("Build the extension without the cross-site script loader")
    files[name] = data
if expected or not {'index.js', 'index.wasm', 'index-web.zx.gz.000'} <= files.keys():
    raise ValueError('Incomplete web bundle')
# Extension CSP permits local modules and WebAssembly, but no inline scripts.
shell = (web / 'index.html').read_text()
if f'/build/web/{app.name}/' not in shell:
    raise ValueError('Mismatched web entry point')
shell = shell.replace(f'/build/web/{app.name}/', './')
shell = re.sub(r' *<link rel="manifest"[^>]+>\n', '', shell)
shell = shell.replace('/site-icons/favicon-32x32.png', 'icons/icon-32.png').replace('/site-icons/icon-192x192.png', 'icons/icon-128.png')
boot, = re.findall(r'<script type="module">(.*?)</script>', shell, re.S)
files['boot.js'] = ('import "./launch.js";\n' + boot).encode()
files['index.html'] = shell.replace(f'<script type="module">{boot}</script>', '<script type="module" src="boot.js"></script>').encode()
manifest = json.loads((source / 'manifest.json').read_text())
manifest['version'] = version
files['manifest.json'] = json.dumps(manifest, indent=2).encode()
for name in ['service_worker.js', 'launch.js', 'breaks.html', 'breaks.js', *manifest['icons'].values()]:
    files[name] = (source / name).read_bytes()
output = root / 'build' / f'inbe-{version}-chrome.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w') as archive:
    for name, data in sorted(files.items()):
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(output, runtime, sha256(output.read_bytes()).hexdigest())

# Firefox runs a background event page and exposes promise APIs via browser.
manifest['background'] = {'scripts': ['service_worker.js']}
manifest['browser_specific_settings'] = {'gecko': {
    'id': 'inbe@waozi.xyz',
    'data_collection_permissions': {'required': ['authenticationInfo', 'healthInfo']},
}}
files['manifest.json'] = json.dumps(manifest, indent=2).encode()
for name in ('launch.js', 'service_worker.js', 'breaks.js'):
    files[name] = files[name].replace(b'chrome.', b'browser.')
output = root / 'build' / f'inbe-{version}-firefox.zip'
with ZipFile(output, 'w') as archive:
    for name, data in sorted(files.items()):
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(output, runtime, sha256(output.read_bytes()).hexdigest())
