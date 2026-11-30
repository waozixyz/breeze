"""Check installed apps, background icons and queued images with production SQLite."""
import argparse
from contextlib import contextmanager, nullcontext
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
from photos_client_fixture import photos_client_fixture
import ctypes.util
import hashlib
import json
import os
from pathlib import Path
import shutil
import shlex
import struct
import subprocess
import tempfile
import zlib
import sys

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey



@contextmanager
def child_packages_fixture(payloads):
    """Use the real child downloader, including a same-size bad first reply."""
    bodies = {hashlib.sha256(data).hexdigest(): data for data in payloads}
    digests = list(bodies)
    requests = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append(self.path)
            digest = self.path.removeprefix('/api/v2/packages/inbe.collection/').removesuffix('.zx')
            if self.path != f'/api/v2/packages/inbe.collection/{digest}.zx' or digest not in bodies:
                self.send_error(404)
                return
            data = bodies[digest]
            if digest == digests[0] and requests.count(self.path) == 1:
                data = data[:-1] + bytes([data[-1] ^ 1])
            self.send_response(200)
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    thread = threading.Thread(target=server.serve_forever)
    thread.start()
    try:
        yield {'NODE_CHILD_FIXTURE_ORIGIN': f'http://127.0.0.1:{server.server_port}'}
        expected = [f'/api/v2/packages/inbe.collection/{digest}.zx'
                    for digest, count in zip(digests, (2, 1)) for _ in range(count)]
        assert requests == expected, requests
    except BaseException:
        print(f'Child fixture requests before failure: {requests}', flush=True)
        raise
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ziran', type=Path, required=True)
    parser.add_argument('--runtime', type=Path, required=True)
    parser.add_argument('--controller', type=Path, help='The reviewed Apps controller used by this build')
    parser.add_argument('--photos-module', type=Path, help='Test this actual current Photos module through signed local download')
    parser.add_argument('--legacy-photos-module', type=Path, help='Validate an exact published legacy Photos bundle')
    parser.add_argument('--output', type=Path, help='Separate output for a concurrent diagnostic run')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    controller = args.controller.resolve() if args.controller else root / 'build/apps-ui/apps.zx'
    work = args.output.resolve() if args.output else root / 'build/node-app-snapshot-test'
    generated = work / 'c'
    if generated.exists():
        shutil.rmtree(generated)
    generated.mkdir(parents=True)
    environment = {key: value for key, value in os.environ.items()
                   if key not in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS',
                                  'SESSION_MANAGER', 'ZIRAN_PACKAGE_MAP')}
    environment.update(HARMONY_DESKTOP_RECOVERY='0', YUE_DESKTOP_RECOVERY='0')
    fixture = work / 'fixtures'
    fixture.mkdir(exist_ok=True)
    source = fixture / 'fixture.zi'
    source.write_text('#program_export\nMain :: () -> s32 { return 1 }\n')
    for name, shape in [('valid', 'S1.6rr:M5 5H10V10H5Z'), ('replacement', 'S1.6rr:M5 5H10V10H5Z'),
                        ('invalid', 'invalid'), ('empty', None)]:
        assets = fixture / name
        assets.mkdir(exist_ok=True)
        if shape is not None:
            (assets / 'sidebar.shape').write_text(shape)
        if name in ('valid', 'replacement'):
            def chunk(kind, data):
                return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
            pixel = bytes([0, 40, 160, 100]) if name == 'valid' else bytes([0, 60, 100, 180])
            (assets / 'picture.png').write_bytes(
                b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) +
                chunk(b'IDAT', zlib.compress(pixel)) + chunk(b'IEND', b''))
        subprocess.run([str(args.ziran.resolve()), 'bundle', '--root', str(fixture),
                        '--entry', 'fixture:Main', '--asset-dir', f'assets/fixture={assets}',
                        '-o', str(fixture / f'{name}.zx'), str(source)],
                       cwd=root, env=environment, check=True)
    (fixture / 'corrupt.zx').write_bytes(b'ZX\0\0invalid envelope')
    guest = fixture / 'fixture_app.zi'
    guest.write_text('''#import "kryon/app_context"
#import "kryon/app_protocol"
#program_export
Main :: () -> s32 {
    if AppMode() == APP_IDENTIFY {
        AppIdentity("fixture")
        AppDescribe("Fixture", "")
        return APP_PROTOCOL
    }
    return 0
}
''')
    leaf = fixture / 'leaf.zx'
    packed_root = fixture / 'root.zx'
    packed_assets = fixture / 'root-assets'
    packed_assets.mkdir(exist_ok=True)
    for target, assets in ((leaf, None), (packed_root, packed_assets)):
        command = [str(args.ziran.resolve()), 'bundle', '--project', '--offline',
                   '--root', str(root), '--module-path', str(fixture),
                   '--entry', 'fixture_app:Main',
                   '-o', str(target)]
        if assets is not None:
            shutil.copyfile(leaf, packed_assets / 'leaf.zx')
            command += ['--asset-dir', f'assets/fixture={assets}']
        command.append(str(guest))
        subprocess.run(command, cwd=root, env=environment, check=True)
    sys.path.insert(0, str(root / 'build/packages/apps/scripts'))
    from node_release import signing_message
    key = Ed25519PrivateKey.generate()
    public = key.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()
    publishers = [dict(key_id='baseline', public_key='1' * 64, app_ids=['inbe.fixture', 'inbe.photos', 'inbe.diary', 'inbe.collection']),
                  dict(key_id='other', public_key=public, app_ids=['inbe.fixture']),
                  dict(key_id='outside', public_key='3' * 64, app_ids=['inbe.someone-else'])]
    photos_key = Ed25519PrivateKey.generate()
    photos_public = photos_key.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()
    publishers.append(dict(key_id='photos-fixture', public_key=photos_public, app_ids=['inbe.photos']))
    publishers += json.loads((root / 'apps/publishers.json').read_text())
    (fixture / 'publishers.json').write_text(json.dumps(publishers))
    # A local collection exercises the trusted host controller and offline
    # companion artwork without depending on an independently published app.
    collection_assets = fixture / 'collection-assets'
    collection_assets.mkdir(exist_ok=True)
    art = fixture / 'collection-art.zx'
    subprocess.run([str(args.ziran.resolve()), 'bundle', '--root', str(fixture),
                    '--entry', 'fixture:Main', '--asset-dir', f'assets/fixture={fixture / "valid"}',
                    '-o', str(art), str(source)], cwd=root, env=environment, check=True)
    art_hash = hashlib.sha256(art.read_bytes()).hexdigest()
    children = []
    guest_source = guest.read_text()
    for index in range(1, 6):
        child = leaf
        if index > 1:
            guest.write_text(guest_source.replace('AppIdentity("fixture")', f'AppIdentity("fixture{index}")'))
            child = fixture / f'child{index}.zx'
            subprocess.run([str(args.ziran.resolve()), 'bundle', '--project', '--offline',
                            '--root', str(root), '--module-path', str(fixture),
                            '--entry', 'fixture_app:Main', '-o', str(child), str(guest)],
                           cwd=root, env=environment, check=True)
        children.append(dict(id=f'inbe.fixture{index}', title=f'Fixture {index}',
                             expected_id='fixture' if index == 1 else f'fixture{index}',
                             protocol='app/1', version='1.0.0',
                             sha256=hashlib.sha256(child.read_bytes()).hexdigest(), bytes=child.stat().st_size,
                             bundle=f'assets/fixture/child{index}.zx',
                             cover=dict(portrait='assets/fixture/picture.png')))
    # The first child's identity stays stable across a content update.
    guest.write_text(guest_source.replace('AppDescribe("Fixture", "")', 'AppDescribe("Fixture updated", "")'))
    updated_leaf = fixture / 'leaf-updated.zx'
    subprocess.run([str(args.ziran.resolve()), 'bundle', '--project', '--offline',
                    '--root', str(root), '--module-path', str(fixture), '--entry', 'fixture_app:Main',
                    '-o', str(updated_leaf), str(guest)], cwd=root, env=environment, check=True)
    collection_source = fixture / 'collection.zi'
    collection_source.write_text(guest_source.replace('AppIdentity("fixture")', 'AppIdentity("collection")')
                                 .replace('AppDescribe("Fixture", "")', 'AppDescribe("Collection", "")'))
    host_api = json.loads((root / 'apps/versions.json').read_text())['host_api']
    for updated in (False, True):
        if updated:
            children[0].update(version='2.0.0', sha256=hashlib.sha256(updated_leaf.read_bytes()).hexdigest(),
                               bytes=updated_leaf.stat().st_size)
        catalog = dict(schema=1, id='inbe.collection', title='Collection', harness='assets/apps/apps.zx',
                       presentation=dict(mode='covers'), children=children,
                       art=dict(sha256=art_hash, bytes=art.stat().st_size))
        (collection_assets / 'catalog.json').write_text(json.dumps(catalog))
        suffix = '-updated' if updated else ''
        collection = fixture / f'collection{suffix}.zx'
        subprocess.run([str(args.ziran.resolve()), 'bundle', '--project', '--offline',
                        '--root', str(root), '--module-path', str(fixture),
                        '--entry', 'collection:Main', '--asset-dir', f'assets/apps={collection_assets}',
                        '-o', str(collection), str(collection_source)], cwd=root, env=environment, check=True)
        metadata = dict(collection=dict(id='inbe.collection', key_id='baseline', host_api=host_api,
                                       version='2.0.0' if updated else '1.0.0', sequence=2 if updated else 1,
                                       bytes=collection.stat().st_size,
                                       complete_bytes=collection.stat().st_size + art.stat().st_size,
                                       sha256=hashlib.sha256(collection.read_bytes()).hexdigest()))
        (fixture / f'embedded-releases{suffix}.json').write_text(json.dumps(metadata))
    collection = fixture / 'collection.zx'
    release = dict(app_id='inbe.fixture', sequence=2, version='2.0.0', runtime='kryon-app-v1',
                   host_api=json.loads((root / 'apps/versions.json').read_text())['host_api'],
                   module_api=2, data_schema=0, key_id='other', dependencies=[],
                   artifacts=[dict(variant='module', sha256=hashlib.sha256(packed_root.read_bytes()).hexdigest(),
                                   size=packed_root.stat().st_size)])
    release['signature'] = key.sign(signing_message(release)).hex()
    (fixture / 'update.json').write_text(json.dumps(release))
    subprocess.run([str(args.ziran.resolve()), 'build', '--target=c', '--project', '--offline',
                    '--define', 'PLATFORM_DESKTOP', '--no-main', '--root', str(root / 'tests'),
                    '-o', str(generated), str(root / 'tests/node_app_snapshot_behavior.zi'),
                    str(root / 'tests/sync_test_host.zi')],
                   cwd=root, env=environment, check=True)
    (generated / 'main.c').write_text(
        '#include "node_app_snapshot_behavior.h"\n#include <stdio.h>\n'
        'int main(void) { int result = Check(); '
        'if (result) fprintf(stderr, "snapshot check %d failed\\n", result); return result; }\n')
    includes = [item for directory in [generated, *sorted(p for p in generated.rglob('*') if p.is_dir())]
                for item in ('-iquote', str(directory))]
    curl_library = os.environ.get('CURL_LIBRARY')
    if not curl_library:
        curl_library = '-l:' + (ctypes.util.find_library('curl') or 'libcurl.so.4')
    result = subprocess.run([os.environ.get('CC', 'cc'), '-std=c11', '-O0', '-ffunction-sections', '-fdata-sections',
                    *shlex.split(os.environ.get('CFLAGS', '')),
                    '-I' + str(root / 'build/packages/ziran/include'), *includes,
                    '-I' + str(root / 'build/packages/monocypher/src'),
                    *map(str, sorted(generated.rglob('*.c'))),
                    str(root / 'tests/node_app_icons_host.c'),
                    str(root / 'build/packages/monocypher/src/monocypher.c'),
                    str(root / 'build/packages/monocypher/src/optional/monocypher-ed25519.c'),
                    str(root / 'vendor-builds/sqlite/sqlite3.c'), str(args.runtime.resolve()),
                    str(root / 'vendor-builds/linux/x86_64/inbe-liboqs/lib/liboqs.a'),
                    '-Wl,--gc-sections', '-Wl,--wrap=BundleOpenBytes',
                    '-Wl,--wrap=TraceLog',
                    '-Wl,--wrap=storage_user_id_buffer',
                    '-lm', '-ldl', '-lpthread', '-lz',
                    *shlex.split(curl_library),
                    '-o', str(work / 'test')])
    if result.returncode:
        raise SystemExit('Snapshot native link failed; see compiler diagnostics above')
    server = photos_client_fixture(args.photos_module, photos_key, signing_message) if args.photos_module else nullcontext({})
    with tempfile.TemporaryDirectory(prefix='profile-', dir=work) as profile, server as photos_env, \
            child_packages_fixture([leaf.read_bytes(), updated_leaf.read_bytes()]) as child_env:
        (Path(profile) / 'packages').mkdir()
        test_environment = environment | {
            'APP_DATA_ROOT': profile,
            **photos_env,
            **child_env,
            'PHOTOS_LEGACY_MODULE': str(args.legacy_photos_module.resolve()) if args.legacy_photos_module else '',
            'ICON_CACHE_PATH': str(Path(profile) / 'fixture.icon'),
            'IMAGE_REPLACEMENT_BUNDLE': str(fixture / 'replacement.zx'),
            'NODE_OPEN_ROOT_BUNDLE': str(packed_root),
            'NODE_OPEN_ROOT_SHA256': hashlib.sha256(packed_root.read_bytes()).hexdigest(),
            'NODE_OPEN_LEAF_SHA256': hashlib.sha256(leaf.read_bytes()).hexdigest(),
            'NODE_OPEN_LEAF_BUNDLE': str(leaf),
            'NODE_EMBEDDED_PUBLISHERS': str(fixture / 'publishers.json'),
            'NODE_EMBEDDED_UPDATE': str(fixture / 'update.json'),
            'NODE_EMBEDDED_COLLECTION_METADATA': str(fixture / 'embedded-releases.json'),
            'NODE_EMBEDDED_COLLECTION': str(collection),
            'NODE_EMBEDDED_COLLECTION_UPDATED': str(fixture / 'collection-updated.zx'),
            'NODE_EMBEDDED_METADATA_UPDATED': str(fixture / 'embedded-releases-updated.json'),
            'NODE_CHILD_UPDATED_BUNDLE': str(updated_leaf),
            'NODE_EMBEDDED_ART': str(art),
            'NODE_EMBEDDED_ART_PATH': 'assets/apps/bundled/collection/' + art_hash + '.zx',
            'NODE_EMBEDDED_CONTROLLER': str(controller),
            **{f'ICON_{name.upper()}_BUNDLE': str(fixture / f'{name}.zx')
               for name in ('valid', 'invalid', 'empty', 'corrupt')},
        }
        subprocess.run([str(work / 'test')], env=test_environment, check=True)
        subprocess.run([str(work / 'test')], env=test_environment | {'NODE_CHILD_OFFLINE': '1'}, check=True)
        for payload in (leaf, updated_leaf):
            digest = hashlib.sha256(payload.read_bytes()).hexdigest()
            cached = Path(profile) / 'packages' / f'child-inbe.collection-{digest}.zx'
            assert cached.read_bytes() == payload.read_bytes(), cached
    if args.legacy_photos_module:
        print('Legacy Photos module: launcher validation and read-only identification passed')
    if args.photos_module:
        print('Actual Photos module: corrupt retries rejected; terminal state retained during metadata check; explicit signed retry, portrait/desktop wrench grant and offline reopen passed')
    print('Installed apps: leaf discovery, background icons, stale-job isolation, deferred images and shared mappings passed')
    print('Photos compression: grant queues once; wrong app, publisher, account, validation, scanning and malformed request rejected')
    print('Embedded apps: identity, publisher scope, API, size and digest rejection; fallback publisher binding; newer signed update precedence; local collection art; child corrupt retry, verified disk reopen, installed-only update, retained record and offline process restart')


if __name__ == '__main__':
    main()
