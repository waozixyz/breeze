#!/usr/bin/env python3
"""Run fdroidserver on release sources and the precise Android release pair."""
from argparse import ArgumentParser
from hashlib import file_digest
from pathlib import Path
import os
import re
import subprocess
import tarfile
import tempfile
from urllib.request import Request, urlopen
import yaml
from fdroidserver import apksigcopier, common, metadata, scanner
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CERT = '47648dc7665db12a97c3077a4892ce29072c756bb31b5c331b8924493c888475'


def git(*args):
    return subprocess.check_output(['git', '-C', ROOT, *args], text=True).strip()


def package(source, version, stage, local):
    suffix = '-unsigned' if stage == 'unsigned' else ''
    name = f'inbe-{version}-fdroid{suffix}.apk'
    manifest = (source / 'android' / f'{stage}.sha256').read_text().splitlines()
    digest, = [line.split('  ')[0] for line in manifest if line.endswith('  ' + name)]
    if not re.fullmatch('[0-9a-f]{64}', digest):
        raise ValueError('Invalid checksum')
    if local:
        path = local / ('signed' if stage == 'signed' else '') / name
    else:
        path = Path.cwd() / name
        url = f'http://127.0.0.1:3000/api/packages/waozi/generic/breeze-android/{digest}/{name}'
        with urlopen(Request(url), timeout=120) as response, path.open('wb') as out:
            while chunk := response.read(1024 * 1024):
                out.write(chunk)
    with path.open('rb') as handle:
        if file_digest(handle, 'sha256').hexdigest() != digest:
            raise ValueError(f'{name} differs from the release manifest')
    return str(path)


def align_202(unsigned):
    # Build 202 was archived with explicit library directories. Android's signer
    # strips them and writes a 0xd935 alignment field on the shifted resources.
    # Reproduce that packaging from the unsigned input alone, before verification.
    revision = '9401d827a2404827ec3de6cb90a879d9fbd3f60d'
    checksum = 'a6ab434128cf796d8eb9c1b9e143249e56b35ddca5f5302e61e43d592ab549c9'
    url = f'https://raw.githubusercontent.com/obfusk/reproducible-apk-tools/{revision}/zipalign.py'
    subprocess.run(['curl', '-fsSL', '--retry', '3', url, '-o', 'zipalign.py'], check=True)
    with open('zipalign.py', 'rb') as tool:
        if file_digest(tool, 'sha256').hexdigest() != checksum:
            raise ValueError('Unverified APK alignment tool')
    apksigcopier.copy_apk(unsigned, 'files.apk', realign=False)
    subprocess.run([sys.executable, 'zipalign.py', '--pad-like-apksigner', '--replace',
                    '4', 'files.apk', 'aligned.apk'], check=True)
    subprocess.run(['zipalign', '-c', '-P', '16', '4', 'aligned.apk'], check=True)
    return str(Path.cwd() / 'aligned.apk')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--apk-dir', type=Path, help='Use the locally built and signed APKs')
    parser.add_argument('--candidate', action='store_true', help='Verify HEAD before creating its release tag')
    common.setup_global_opts(parser)
    args = common.parse_args(parser)
    local = args.apk_dir.resolve() if args.apk_dir else None
    version = dict(line.split('=') for line in (ROOT / 'android/version.properties').read_text().splitlines())
    name, code = version['versionName'], version['versionCode']
    if not re.fullmatch(r'\d+\.\d+\.\d+', name) or not code.isdecimal():
        raise ValueError('Invalid release version')
    ref = 'HEAD' if args.candidate else f'refs/tags/v{name}'
    revision = git('rev-parse', '--verify', ref + '^{commit}')
    sdk = Path(os.environ['ANDROID_HOME']).resolve(strict=True)
    tools = sdk / 'build-tools/36.0.0'
    os.environ['PATH'] = str(tools) + os.pathsep + os.environ['PATH']
    with tempfile.TemporaryDirectory() as work:
        os.chdir(work)
        Path('config.yml').write_text(yaml.safe_dump({'sdk_path': str(sdk), 'build_tools': '36.0.0'}))
        common.get_config()
        common.get_options().json = True
        source = Path(work) / 'source'
        print('Scanning release', name, revision, flush=True)
        with subprocess.Popen(['git', '-C', ROOT, 'archive', revision], stdout=subprocess.PIPE) as proc:
            with tarfile.open(fileobj=proc.stdout, mode='r|') as archive:
                archive.extractall(source, filter='data')
            if proc.wait():
                raise RuntimeError('Source archive failed')
        scan = scanner.MessageStore()
        # Match fdroiddata’s scandelete rule for the website-only SQL.js asset.
        build = metadata.Build()
        build.scandelete = ["site/static/assets-sqljs-1.12.0"]
        if scanner.scan_source(str(source), build, json_per_build=scan):
            print(scan.errors, flush=True)
            raise RuntimeError('F-Droid source scan failed')
        print('F-Droid source scan passed', flush=True)
        unsigned = package(source, name, 'unsigned', local)
        signed = package(source, name, 'signed', local)
        result = subprocess.check_output(['apksigner', 'verify', '--print-certs', signed], text=True)
        if re.findall(r'certificate SHA-256 digest: (\w+)', result) != [CERT]:
            raise ValueError('Unexpected release signer')
        for apk in (unsigned, signed):
            subprocess.run([sys.executable, str(ROOT / 'android/check-distribution.py'),
                            'fdroid', apk], check=True)
            with ZipFile(apk) as archive:
                if any(item.endswith(".wasm") for item in archive.namelist()):
                    raise ValueError("Website binary packaged in Android build")
            info = subprocess.check_output(['aapt', 'dump', 'badging', apk], text=True)
            if not info.startswith(f"package: name='xyz.waozi.inbe' versionCode='{code}' versionName='{name}'"):
                raise ValueError('Wrong package or version')
            subprocess.run(['fdroid', 'scanner', '--exit-code', apk], check=True)
        if code == '202':
            unsigned = align_202(unsigned)
        error = common.verify_apks(signed, unsigned, work)
        if error:
            raise RuntimeError(error)
        print('F-Droid binary scans and signature comparison passed')


if __name__ == '__main__':
    main()
