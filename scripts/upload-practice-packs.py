#!/usr/bin/env python3
"""Publish pinned, prepared practice content without building any app.

Run after standalone content preparation and committing the Practices snapshot:
    python3 scripts/upload-practice-packs.py --prepared PATH/TO/prepared

Signing uses INBE_PACKAGE_SIGNING_KEY or the existing local publisher key.
Only immutable packs and descriptors are uploaded; app pointers are unchanged.
"""
import argparse
from hashlib import sha256
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
NODE = "https://api.waozi.xyz/api/v2/packages/inbe.practices/"
TARGET = os.environ.get("INBE_NODE_SSH_TARGET", "root@107.175.0.107")
STORE = os.environ.get("INBE_NODE_PACKAGE_STORE", "/var/lib/daochi/daochi.db.packages")
KEY = ROOT / "backup/package-publisher/2026-10/publisher.pem"
KEY_ID = os.environ.get("INBE_PACKAGE_KEY_ID", "inbe-2026-10")
PACK_DIRECTORY = ROOT / "build/practice-content"
RECEIPT = ROOT / "backup/practice-packs/uploads.txt"
# The node's proxy refuses Python's default user agent with 403, which would
# read as a paid pack that is present.
HEADERS = {"User-Agent": "InnerBreeze-practice-packs/1"}

spec = importlib.util.spec_from_file_location("package_release", ROOT / "scripts/package-release.py")
package_release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package_release)


def served(digest, timeout=30):
    """The node's status for a pack: 200 served, 403 paid and present, 404 missing."""
    request = urllib.request.Request(NODE + digest + ".zx", method="HEAD", headers=HEADERS)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code


def matches(digest, size, timeout=120):
    request = urllib.request.Request(NODE + digest + ".zx", headers=HEADERS)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        checksum = sha256()
        count = 0
        while block := response.read(65536):
            count += len(block)
            if count > size:
                return False
            checksum.update(block)
    return count == size and checksum.hexdigest() == digest


def pack_identifier(pack):
    """The built filename without .zx, including its language and voice."""
    return (pack['practice'] + ('.' + pack['language'] if pack['language'] else '') +
            ('.' + pack['voice'] if pack.get('voice') else ''))


def select_packs(catalog, identifiers=None, content=None):
    if identifiers is not None:
        known = {pack_identifier(pack) for pack in catalog}
        unknown = set(identifiers) - known
        if not identifiers or unknown or not all(identifiers):
            raise ValueError('unknown or empty pack selection: ' + ', '.join(sorted(unknown)))
        return [pack for pack in catalog if pack_identifier(pack) in set(identifiers)]
    return [pack for pack in catalog if not content or
            (pack['practice'] in content and not pack['language'])]


def stage_payload(directory, pack):
    name = pack_identifier(pack)
    digest = pack['sha256']
    target = directory / (digest + '.zx')
    shutil.copyfile(PACK_DIRECTORY / (name + '.zx'), target)
    with target.open('rb') as stream:
        checksum = sha256()
        while block := stream.read(65536):
            checksum.update(block)
    if target.stat().st_size != pack['size'] or checksum.hexdigest() != digest:
        raise ValueError('practice content differs from its signed catalog')


def stage_archived_packs(store, packs, metadata_directory, publishers):
    """Stage exact content with trusted CI signatures, retaining paid gates."""
    directory = store / 'inbe.practices'
    directory.mkdir()
    for pack in packs:
        name = pack_identifier(pack)
        digest = pack['sha256']
        filename = digest + '.zx.release-v2.json'
        marker = metadata_directory / (digest + '.zx.product')
        if marker.exists() and marker.read_text() != pack.get('product', ''):
            raise ValueError(f'{name}: archived product marker differs from the pinned catalog')
        with (metadata_directory / filename).open('rb') as source:
            encoded = source.read(65537)
        if len(encoded) > 65536:
            raise ValueError(f'{name}: signed descriptor is too large')
        value = json.loads(encoded)
        package_release.validate_release(value, 'inbe.practices', publishers)
        expected = [dict(variant='module', sha256=digest, size=pack['size'])]
        if value['data_schema'] != 1 or value['artifacts'] != expected:
            raise ValueError(f'{name}: signed descriptor differs from the catalog')
        stage_payload(directory, pack)
        if pack.get('product'):
            package_release.atomic_write(directory / (digest + '.zx.product'), pack['product'].encode())
        package_release.atomic_write(directory / filename, encoded)


def archive_destination_guard(publishers):
    """Match the configured store's current release to the public node before writing."""
    origin = NODE.split('/api/', 1)[0]
    with package_release.open_public_url(NODE + 'latest?format=zx&bucket=0', 15) as response:
        encoded = response.read(65537)
    if len(encoded) > 65536:
        raise ValueError('public Practices descriptor is too large')
    value = json.loads(encoded)
    package_release.validate_release(value, 'inbe.practices', publishers)
    digest = sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()
    with package_release.open_public_url(origin + '/api/v1/node', 15) as response:
        encoded = response.read(65537)
    if len(encoded) > 65536:
        raise ValueError('public Mesh node status is too large')
    public_revision = json.loads(encoded)['build_version']
    program = """import hashlib, json, pathlib, sys, urllib.request
root = pathlib.Path('inbe.practices')
latest = root / 'latest-v2.json'
if root.is_symlink() or latest.is_symlink():
    sys.exit('Configured store has a symlinked Practices release')
with latest.open('rb') as source:
    encoded = source.read(65537)
if len(encoded) > 65536:
    sys.exit('Configured store has an oversized Practices descriptor')
actual = hashlib.sha256(json.dumps(json.loads(encoded), sort_keys=True).encode()).hexdigest()
with urllib.request.urlopen('http://127.0.0.1:8080/api/v1/node', timeout=8) as response:
    revision = json.loads(response.read(65537))['build_version']
if actual != sys.argv[1] or revision != sys.argv[2]:
    sys.exit('Configured store does not match the public Mesh node and Practices release')
"""
    return shlex.join(['python3', '-c', program, digest, public_revision])


def stage_selected_packs(store, packs):
    """Sign only the selected immutable content; never stage app releases."""
    secret = os.environ.get('INBE_PACKAGE_SIGNING_KEY')
    key_bytes = secret.encode() if secret else KEY.read_bytes()
    key = package_release.serialization.load_pem_private_key(key_bytes, password=None)
    if not isinstance(key, package_release.Ed25519PrivateKey):
        raise ValueError('publisher key must be Ed25519')
    publishers = json.loads((ROOT / 'apps/publishers.json').read_text())
    public_key = key.public_key().public_bytes(package_release.serialization.Encoding.Raw,
        package_release.serialization.PublicFormat.Raw).hex()
    trusted = package_release.node_release.trusted_pin(publishers, KEY_ID, 'inbe.practices')
    if trusted is None or trusted['public_key'] != public_key:
        raise ValueError('signing key must match the public key shipped in apps/publishers.json')
    versions = json.loads((ROOT / 'apps/versions.json').read_text())
    component = versions['apps']['practices']
    if component['id'] != 'inbe.practices':
        raise ValueError('invalid Practices package identity')
    directory = store / 'inbe.practices'
    directory.mkdir(parents=True, exist_ok=True)
    for pack in packs:
        digest = pack['sha256']
        stage_payload(directory, pack)
        value = dict(app_id=component['id'], sequence=component['sequence'],
                     version=component['version'], runtime='kryon-app-v1',
                     host_api=component.get('host_api', versions['host_api']),
                     module_api=versions['module_api'], data_schema=1, key_id=KEY_ID,
                     artifacts=[dict(variant='module', sha256=digest, size=pack['size'])],
                     dependencies=[])
        value['signature'] = key.sign(package_release.signing_message(value)).hex()
        package_release.validate_release(value, 'inbe.practices', publishers)
        package_release.atomic_write(directory / (digest + '.zx.release-v2.json'),
            (json.dumps(value, separators=(',', ':')) + chr(10)).encode())
        if pack.get('product'):
            package_release.atomic_write(directory / (digest + '.zx.product'), pack['product'].encode())


def sun_salutation_downloads(packs):
    """Downloads the Sun Salutation pack this build lists and checks its bytes."""
    pack = next(pack for pack in packs if pack["practice"] == "sunsalutation" and not pack["language"])
    started = time.monotonic()
    if not matches(pack["sha256"], pack["size"]):
        print("Sun Salutation does not download exactly from the node", file=sys.stderr)
        return False
    print(f"Sun Salutation downloads from the node: {pack['size'] / 1e6:.1f} MB "
          f"in {time.monotonic() - started:.1f} s")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="only report packs missing on the node")
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--content", action="append",
                        choices=json.loads((ROOT / "apps/practice/content.json").read_text())["practices"],
                        help="limit this attempt to the named practice's content pack; repeat for another practice")
    selection.add_argument('--pack', action='append',
                           help='exact catalog filename without .zx, e.g. astral_projection.pt, guide.pt or taichi.en.male; repeat for another pack')
    parser.add_argument('--signed-metadata', type=Path,
                        help='restore selected public packs with their original signed descriptors')
    from practice_media import MEDIA
    parser.add_argument('--prepared', type=Path, default=MEDIA / 'prepared',
                        help='Committed prepared content snapshot, independent of builds')
    parser.add_argument('--sign-only', type=Path, help='Export only signed descriptors to a new directory; do not upload')
    parser.add_argument('--receiver', action='store_true', help='Publish the single Sun Salutation repair through the restricted CI receiver')
    args = parser.parse_args()
    if args.sign_only and (args.check or args.signed_metadata or args.receiver):
        parser.error('--sign-only cannot be combined with checking, restoration or receiver upload')
    global PACK_DIRECTORY
    PACK_DIRECTORY = args.prepared / 'packs'
    if args.signed_metadata and (not args.pack or args.check):
        parser.error('--signed-metadata requires --pack and cannot be used with --check')
    catalog = json.loads((args.prepared / 'assets/catalog.json').read_bytes())
    practices = catalog['packs'] + [dict(practice='guide', **row) for row in catalog.get('guide', [])]
    try:
        listed = select_packs(practices, args.pack, args.content)
    except ValueError as error:
        parser.error(str(error))
    sun_content = any(pack['practice'] == 'sunsalutation' and not pack['language'] for pack in listed)
    if args.receiver and (len(listed) != 1 or not sun_content or args.check or args.signed_metadata):
        parser.error('--receiver requires only the Sun Salutation picture pack')
    with tempfile.TemporaryDirectory(prefix="inbe-practice-packs-") as scratch:
        store = Path(scratch)
        # Availability checks need only the catalog, not a signing key or any
        # unrelated app bundle. Installation must also work on build hosts
        # that do not hold the private publisher key.
        if args.check:
            missing = []
            for pack in listed:
                status = served(pack['sha256'])
                expected = 403 if pack.get('product') else 200
                if status == 404:
                    missing.append(pack)
                elif status != expected:
                    raise SystemExit(f"node answered {status} for practice pack {pack_identifier(pack)}")
            print(f"{len(listed)} pinned packs, {len(missing)} missing on the node")
            if missing:
                for pack in missing:
                    print(f"missing: {pack_identifier(pack)}", file=sys.stderr)
                return 1
            if args.pack is not None:
                for pack in listed:
                    if not pack.get('product') and not matches(pack['sha256'], pack['size']):
                        raise SystemExit(f"pack {pack['sha256']} is not served exactly")
            return 0 if not sun_content or sun_salutation_downloads(listed) else 1
        # Only content is being delivered. Requiring a complete, matching
        # root and every unrelated app here made local content repair fail
        # before it could upload the practice the installed build requests.
        if args.signed_metadata:
            publishers = json.loads((ROOT / 'apps/publishers.json').read_bytes())
            stage_archived_packs(store, listed, args.signed_metadata, publishers)
        else:
            stage_selected_packs(store, listed)
        directory = store / "inbe.practices"
        if args.sign_only:
            args.sign_only.mkdir(parents=True, exist_ok=False)
            for descriptor in sorted(directory.glob('*.zx.release-v2.json')):
                shutil.copyfile(descriptor, args.sign_only / descriptor.name)
            print(f'Exported {len(listed)} signed descriptors; no upload performed')
            return 0
        # Only selected catalog content can reach the transport.
        catalog = {pack["sha256"] for pack in listed}
        packs = sorted(directory / (digest + ".zx") for digest in catalog)
        missing = []
        for path in packs:
            digest = path.stem
            gated = (directory / (digest + ".zx.product")).exists()
            status = served(digest)
            if status == 404:
                missing.append(path)
            elif status != (403 if gated else 200):
                raise SystemExit(f"node answered {status} for {'paid' if gated else 'free'} pack {digest}")
        print(f"{len(packs)} pinned packs, {len(missing)} missing on the node")
        if not missing:
            if args.pack is not None:
                for path in packs:
                    if not (directory / (path.stem + '.zx.product')).exists() and not matches(path.stem, path.stat().st_size):
                        raise SystemExit(f'pack {path.stem} is not served exactly')
            return 0 if not sun_content or sun_salutation_downloads(listed) else 1
        if args.receiver:
            pack = listed[0]
            package_release.validate_repair_assets((directory / (pack['sha256'] + '.zx')).read_bytes())
            package_release.publish_content_repair(store, pack['sha256'], TARGET, STORE)
            if served(pack['sha256']) != 200 or not sun_salutation_downloads(listed):
                raise SystemExit('Sun Salutation repair is not served exactly')
            print('Sun Salutation repair published through the restricted receiver')
            return 0
        archive = io.BytesIO()
        members = []
        with tarfile.open(fileobj=archive, mode="w") as tar:
            for path in missing:
                for suffix in (".zx.product", ".zx", ".zx.release-v2.json"):
                    member = directory / (path.stem + suffix)
                    if member.exists():
                        info = tar.gettarinfo(str(member), arcname="inbe.practices/" + member.name)
                        info.uid = info.gid = 0
                        info.uname = info.gname = "root"
                        info.mode = 0o600
                        with member.open("rb") as handle:
                            tar.addfile(info, handle)
                        members.append(info.name)
        # Extract only into the practices folder, never over a file that is
        # already there: packs are immutable once served.
        # The node runs as the package store's owner, which may be a service
        # account rather than the SSH upload user. Keep private pack files
        # readable by that owner after extraction.
        permissions = ' '.join(shlex.quote(name) for name in members)
        ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes']
        if os.environ.get('INBE_SSH_IDENTITY'):
            ssh += ['-i', os.environ['INBE_SSH_IDENTITY'], '-o', 'IdentitiesOnly=yes']
        if os.environ.get('INBE_SSH_KNOWN_HOSTS'):
            ssh += ['-o', 'UserKnownHostsFile=' + os.environ['INBE_SSH_KNOWN_HOSTS']]
        target = 'cd ' + shlex.quote(STORE) + ' && '
        if args.signed_metadata:
            ssh += ['-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=8']
            target += archive_destination_guard(publishers) + ' && '
        command = ("set -e; " + target + "tar -x --keep-old-files --no-same-permissions "
                   "--wildcards 'inbe.practices/*' -f - && "
                   "chown --reference=inbe.practices -- " + permissions +
                   " && chmod 600 -- " + permissions)
        subprocess.run([*ssh, TARGET, command],
                       input=archive.getvalue(), check=True)
        lines = []
        for path in (packs if args.pack is not None else missing):
            digest = path.stem
            gated = (directory / (digest + ".zx.product")).exists()
            if gated:
                if served(digest) != 403:
                    raise SystemExit(f"paid pack {digest} is not withheld by the node")
            elif not matches(digest, path.stat().st_size):
                raise SystemExit(f"pack {digest} is not served exactly")
            if path in missing:
                lines.append(f"{digest} {path.stat().st_size} {'paid' if gated else 'free'}")
        print("\n".join(lines))
        print(f"Uploaded {len(lines)} practice packs; each is served")
        if sun_content and not sun_salutation_downloads(listed):
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
