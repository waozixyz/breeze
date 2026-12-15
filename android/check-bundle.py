"""Match the Play bundle to the actual Google-enabled APK before signing."""
from pathlib import Path
from zipfile import ZipFile

version = dict(line.split('=') for line in Path('android/version.properties').read_text().splitlines())['versionName']
base = Path('build') / f'inbe-{version}-gplay-unsigned'
with ZipFile(str(base) + '.apk') as apk, ZipFile(str(base) + '.aab') as bundle:
    required = {'assets/app.zx', 'lib/arm64-v8a/libziran.so', 'lib/armeabi-v7a/libziran.so'}
    files = {p for p in apk.namelist() if p.startswith(('assets/', 'lib/')) and not p.endswith('/')}
    packaged = {p[5:] for p in bundle.namelist() if p.startswith(('base/assets/', 'base/lib/')) and not p.endswith('/')}
    if not required <= files or files != packaged:
        raise ValueError('Unexpected Play bundle assets or architectures')
    for name in files:
        if apk.read(name) != bundle.read('base/' + name):
            raise ValueError('Play payload differs at ' + name)
    if not bundle.getinfo('base/dex/classes.dex').file_size or not bundle.getinfo('base/manifest/AndroidManifest.xml').file_size:
        raise ValueError('Incomplete Play base module')
print('Play bundle and APK assets and native code match')
