#!/usr/bin/env python3
"""Check compiled distribution metadata and excluded connector payloads."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DESCRIPTOR = re.compile(rb'\{"version":1,"edition":"(direct|fdroid|gplay|unknown)","waltPay":(true|false)\}')
FORBIDDEN = re.compile(rb'pay\.walt\.io|wpay/store-api|Wpay-Store-Api-Key|purchases/walt|walt-funding\.(?:tsx|ts)|walt_pay|Pay via Walt|Walt Pay', re.I)


def release_sdk():
    """The Ziran an image was built with: a newer one may not read it.

    A build names its own in BREEZE_ZIRAN; a finished release was built with
    the one in release/source.sh.
    """
    if os.environ.get('BREEZE_ZIRAN'):
        return Path(os.environ['BREEZE_ZIRAN'])
    source = (ROOT / 'release/source.sh').read_text()
    revision = re.search(r'^revision=([a-f0-9]{40})$', source, re.M)[1]
    cache = Path(os.environ.get('XDG_CACHE_HOME') or Path.home() / '.cache')
    # A release on the build host can use the canonical SDK directly. Never
    # select a different revision just because its executable is available.
    for sdk in (cache / 'breeze-release-sdk' / revision, ROOT.parents[1] / 'ziran/ziran'):
        if not (sdk / 'ziran').is_file():
            continue
        head = subprocess.check_output(['git', '-C', sdk, 'rev-parse', 'HEAD'], text=True).strip()
        if head == revision:
            return sdk / 'ziran'
    raise SystemExit(f'Ziran {revision} is required for release verification')


def graph(path, edition, exclude=False):
    sdk = release_sdk()
    # ZX encodes its text pool. Inspect the verified decoded module/resource
    # graph as well as raw bytes; stream large inspection output through disk.
    with tempfile.TemporaryFile() as output:
        subprocess.run([str(sdk), 'inspect', str(path), '--graph'], stdout=output, check=True)
        output.seek(0)
        scan(output, edition, exclude=exclude)


def scan(handle, edition, image=False, exclude=False, required=()):
    missing = set(required)
    tail = b""
    descriptors = []
    offset = 0
    seen = set()
    connector = False
    while chunk := handle.read(1024 * 1024):
        data = tail + chunk
        if missing:
            missing = {marker for marker in missing if marker not in data}
        if FORBIDDEN.search(data):
            connector = True
            if edition != "direct" or exclude:
                raise ValueError("Excluded connector payload found")
        if image:
            for match in DESCRIPTOR.finditer(data):
                position = offset - len(tail) + match.start()
                if position not in seen:
                    descriptors.append(json.loads(match.group()))
                    seen.add(position)
        offset += len(chunk)
        tail = data[-512:]
    if missing:
        raise ValueError(f"{handle.name} lacks embedded WebP guide support")
    if image:
        if len(descriptors) != 1 or descriptors[0]["edition"] != edition:
            raise ValueError("Missing, ambiguous or mismatched distribution descriptor")
        if edition != "direct" and descriptors[0]["waltPay"]:
            raise ValueError("Excluded distribution enables Walt")
        if not descriptors[0]["waltPay"] and connector:
            raise ValueError("Disabled capability contains connector payload")
        return descriptors[0]


def check(path, edition, decoded=True, moto_guests=False, webp_guides=False):
    path = Path(path)
    if path.suffix in (".apk", ".aab"):
        with ZipFile(path) as archive:
            names = archive.namelist()
            app_image = 'base/assets/app.zx' if path.suffix == '.aab' else 'assets/app.zx'
            guest_files = {Path(n).name for n in names} & {'guest-debug.txt', 'guest-catalog-url.txt'}
            if guest_files and not (moto_guests and path.suffix == '.apk' and edition == 'direct'):
                raise ValueError('Guests are restricted to Moto verification APKs')
            if moto_guests and 'assets/guest-debug.txt' not in names:
                raise ValueError('Missing Moto guest marker')
            if app_image not in names:
                raise ValueError("Portable image missing")
            with archive.open(app_image) as handle:
                descriptor = scan(handle, edition, True)
            exclude = not descriptor["waltPay"]
            # Check both the glTF parser and the Three texture loader in every ABI.
            libraries = {n for n in names if n.endswith('/libziran.so')}
            if webp_guides and not libraries:
                raise ValueError("Missing native guide loader")
            for name in names:
                if (edition != "direct" or exclude) and FORBIDDEN.search(name.encode()):
                    raise ValueError("Excluded connector resource name")
                with archive.open(name) as handle:
                    required = ()
                    if webp_guides and name in libraries:
                        required = (b"EXT_texture_webp", b"embedded PNG or WebP")
                    scan(handle, edition, name == app_image, exclude, required)
                if name == app_image and decoded:
                    with tempfile.TemporaryDirectory() as directory:
                        image = Path(directory) / 'app.zx'
                        with archive.open(name) as source, image.open('wb') as target:
                            shutil.copyfileobj(source, target)
                        graph(image, edition, exclude)
    else:
        with path.open("rb") as handle:
            descriptor = scan(handle, edition, True)
        if decoded:
            graph(path, edition, not descriptor["waltPay"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edition", choices=("fdroid", "gplay", "direct", "unknown"))
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--raw", action="store_true",
                        help="scan payloads only; the build job inspected the decoded image")
    parser.add_argument("--moto-guests", action="store_true")
    parser.add_argument("--webp-guides", action="store_true")
    args = parser.parse_args()
    check(args.artifact, args.edition, not args.raw, args.moto_guests, args.webp_guides)
    print("Distribution metadata and connector scan passed:", args.edition)
