"""Match the Play bundle to the actual Google-enabled APK before signing."""
from pathlib import Path
from zipfile import ZipFile
import sys
import subprocess

version = dict(line.split('=') for line in Path('android/version.properties').read_text().splitlines())['versionName']
base = Path('build') / f'inbe-{version}-gplay-unsigned'

suffixes = ['', '-fdroid', '-gplay']
if '--splits' in sys.argv:
    suffixes.extend(['-arm64-v8a', '-armeabi-v7a', '-x86', '-x86_64'])
for suffix in suffixes:
    edition = 'fdroid' if suffix == '-fdroid' else 'gplay' if suffix == '-gplay' else 'direct'
    subprocess.run([sys.executable, 'android/check-distribution.py', edition,
                    str(Path('build') / f'inbe-{version}{suffix}-unsigned.apk'),
                    *(['--raw'] if '--raw' in sys.argv else [])], check=True)
    with ZipFile(Path('build') / f'inbe-{version}{suffix}-unsigned.apk') as package:
        with package.open('assets/app.zx') as image:
            if image.read(8) != b'ZX04\x04\x00\x00\x00':
                raise ValueError(f'Expected ZX04 in {package.filename}')
with ZipFile(str(base) + '.apk') as apk, ZipFile(str(base) + '.aab') as bundle:
    required = {'assets/app.zx', 'lib/arm64-v8a/libziran.so', 'lib/armeabi-v7a/libziran.so'}
    files = {p for p in apk.namelist() if p.startswith(('assets/', 'lib/')) and not p.endswith('/')}
    packaged = {p[5:]: p for p in bundle.namelist() if p.startswith(('base/assets/', 'base/lib/')) and not p.endswith('/')}
    # Gradle puts dex optimization profiles in bundle metadata until APK generation.
    for profile in ('baseline.prof', 'baseline.profm'):
        path = 'BUNDLE-METADATA/com.android.tools.build.profiles/' + profile
        if path in bundle.namelist():
            packaged['assets/dexopt/' + profile] = path
    if not required <= files or files != packaged.keys():
        raise ValueError('Unexpected Play bundle assets or architectures')
    for name in files:
        if apk.read(name) != bundle.read(packaged[name]):
            raise ValueError('Play payload differs at ' + name)
    manifest = bundle.read('base/manifest/AndroidManifest.xml')
    if b'android.permission.QUERY_ALL_PACKAGES' in manifest:
        raise ValueError('Breeze must use scoped package visibility in the Play bundle')
    if not bundle.getinfo('base/dex/classes.dex').file_size or not manifest:
        raise ValueError('Incomplete Play base module')
print('Play bundle and APK assets and native code match')
