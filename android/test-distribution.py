#!/usr/bin/env python3
"""Exercise the actual Breeze parser and scanners with the current compiler."""
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import sys
from zipfile import ZipFile

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('scanner', ROOT / 'android/check-distribution.py')
scanner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scanner)
SDK = Path(os.environ.get('ZIRAN_ROOT') or ROOT.parents[1] / 'ziran/ziran').resolve()
os.environ['BREEZE_ZIRAN'] = str(SDK / 'ziran')
for bad in (b'Wpay-Store-Api-Key', b'https://pay.walt.io/', b'/purchases/walt/intents', b'walt-funding.tsx'):
    try:
        scanner.scan(io.BytesIO(b'x' * (1024 * 1024 - 4) + bad), 'fdroid')
    except ValueError:
        pass
    else:
        raise AssertionError('Scanner accepted excluded payload')
with tempfile.TemporaryDirectory(prefix='breeze-distribution-') as directory:
    root = Path(directory)
    shutil.copyfile(ROOT / 'src/profile/distribution.ts', root / 'distribution.ts')
    # The host module Breeze pins, from committed files.
    packages = json.loads((ROOT / 'ziran.lock').read_text())['packages']
    sources, pending = {}, ['ziran/host']
    while pending:
        name = pending.pop()
        if name not in sources:
            sources[name] = os.path.relpath(ROOT / packages[name]['source'], root.resolve())
            pending += packages[name]['dependencies']
    (root / 'ziran.toml').write_text(
        '[dependencies]\n"ziran/host" = "%s"\n[sources]\n' % packages['ziran/host']['commit']
        + ''.join(f'"{name}" = {json.dumps(path)}\n'
                  for name, path in sources.items()))
    subprocess.run([str(SDK / 'ziran'), 'update'], cwd=root, check=True, stdout=subprocess.DEVNULL)
    cases = [None, '', 'null', '{}', '{', '{"version":2,"edition":"direct","waltPay":true}']
    cases += [json.dumps(dict(version=1, edition=e, waltPay=w)) for e in ('gplay','fdroid','direct','unknown','other') for w in (False,True)]
    expressions = ['undefined' if raw is None else json.dumps(raw) for raw in cases]
    shutil.copyfile(ROOT / 'src/navigation/releases.ts', root / 'releases.ts')
    website = 'https://werk.waozi.xyz/'
    direct = 'https://github.com/waozixyz/werk/releases/latest/download/werk-android.apk'
    fdroid = 'https://f-droid.org/packages/xyz.waozi.pass/'
    destinations = {
        None: website,
        'sideload': direct,
        'com.android.packageinstaller': direct,
        'com.google.android.packageinstaller': direct,
        'com.android.shell': direct,
        'org.fdroid.fdroid': fdroid,
        'org.fdroid.basic': fdroid,
        'com.android.vending': website,
        'unknown': website,
        'unverified.store': website,
    }
    subprocess.run(['node', str(ROOT / 'android/test-more-apps.mjs'),
                    json.dumps(list(destinations.items()))], check=True)
    checks = [f'print(JSON.stringify(distribution({expr})));' for expr in expressions]
    for source in destinations:
        expr = 'undefined' if source is None else json.dumps(source)
        checks.append(f'print(JSON.stringify(werkzeug[route({expr})]));')
    (root / 'main.ts').write_text(
        'import {print} from "ziran"; import {distribution} from "./distribution"; '
        'import {route, werkzeug} from "./releases"; export function main() {\n'
        + '\n'.join(checks) + '\n}')
    env = dict(os.environ, ZIRAN_DISTRIBUTION='fdroid', ZIRAN_WALT_PAY='1')
    image = root / 'main.zx'
    subprocess.run([str(SDK / 'ziran'), 'build', 'main.ts', '-o', str(image)], cwd=root, env=env, check=True)
    output = subprocess.check_output([str(SDK / 'ziran'), 'run', str(image)], cwd=root, env=env, text=True)
    results = [json.loads(line) for line in output.splitlines()]
    assert results[len(cases):] == list(destinations.values())
    assert results[:6] == [dict(edition='unknown',waltPay=False)] * 6
    for result, raw in zip(results[6:], cases[6:]):
        value = json.loads(raw)
        edition = value['edition'] if value['edition'] != 'other' else 'unknown'
        assert result == dict(edition=edition,waltPay=edition == 'direct' and value['waltPay'])
    scanner.check(image, 'fdroid')
    for suffix, name in (('.apk','assets/app.zx'),('.aab','base/assets/app.zx')):
        package = root / ('fixture' + suffix)
        with ZipFile(package, 'w') as archive:
            archive.write(image, name)
        scanner.check(package, 'fdroid')
        with ZipFile(package, 'a') as archive:
            archive.writestr('classes.dex', b'Wpay-Store-Api-Key')
        try:
            scanner.check(package, 'fdroid')
        except ValueError:
            pass
        else:
            raise AssertionError('Packaged connector was accepted')
    for edition in ('gplay','direct','unknown'):
        try:
            scanner.check(image,edition)
        except ValueError:
            pass
        else:
            raise AssertionError('Mismatched image identity accepted')
    direct = root / 'direct-off.zx'
    subprocess.run([str(SDK / 'ziran'), 'build', 'main.ts', '-o', str(direct)], cwd=root,
                   env=dict(env, ZIRAN_DISTRIBUTION='direct', ZIRAN_WALT_PAY='0'), check=True)
    scanner.check(direct, 'direct')
    for marker in ('guest-debug.txt', 'guest-catalog-url.txt'):
        for suffix, prefix in (('.apk', 'assets/'), ('.aab', 'base/assets/')):
            test = root / ('guests' + suffix)
            with ZipFile(test, 'w') as archive:
                archive.write(direct, prefix + 'app.zx')
                archive.writestr(prefix + marker, b'1')
            try:
                scanner.check(test, 'direct', decoded=False)
            except ValueError as error:
                assert 'Moto' in str(error)
            else:
                raise AssertionError('Guest asset accepted in a regular build')
            if suffix == '.apk' and marker == 'guest-debug.txt':
                scanner.check(test, 'direct', decoded=False, moto_guests=True)
    package = root / 'direct-off.apk'
    with ZipFile(package, 'w') as archive:
        archive.write(direct, 'assets/app.zx')
        archive.writestr('classes.dex', b'Wpay-Store-Api-Key')
    try:
        scanner.check(package, 'direct')
    except ValueError:
        pass
    else:
        raise AssertionError('Disabled direct capability accepted packaged connector')
print('16 parser cases, 10 installer cases, split-chunk and packaged-payload rejection, real image/APK/AAB graph scans passed')
