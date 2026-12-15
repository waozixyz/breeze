"""Transfer hash-pinned release files between the release builder, signer and publisher."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from uuid import uuid4
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

SERVER = 'https://git.waozi.xyz'
# The repository-scoped Build runner uses Gitea's local endpoint.
BUILD_SERVER = 'http://127.0.0.1:3000'
REPO = 'waozi/breeze'
VERSION = dict(line.split('=', 1) for line in Path('android/version.properties').read_text().splitlines())['versionName']
if not re.fullmatch(r'\d+\.\d+\.\d+', VERSION):
    raise ValueError('Invalid release version')


def editions(stage):
    if stage == 'bundle':
        return [Path('build') / f'inbe-{VERSION}-gplay-unsigned.aab']
    if stage == 'play':
        return [Path('build/signed') / f'inbe-{VERSION}-gplay.aab']
    if stage == 'chrome':
        return [Path('build') / f'inbe-{VERSION}-chrome.zip']
    suffix = '-unsigned' if stage == 'unsigned' else ''
    directory = Path('build') if suffix else Path('build/signed')
    return [directory / f'inbe-{VERSION}{edition}{suffix}.apk' for edition in ('', '-fdroid', '-gplay')]


def transfer(stage, upload=False, verify_only=False):
    manifest = Path(f'android/{stage}.sha256')
    server = BUILD_SERVER if os.getenv('GITHUB_SERVER_URL', '').rstrip('/') == BUILD_SERVER and not upload else SERVER
    if upload:
        from registry import Registry
        registry = Registry(SERVER, timeout=180)
        checksums = {p.name: sha256(p.read_bytes()).hexdigest() for p in editions(stage)}
    else:
        checksums = {}
        for line in manifest.read_text().splitlines():
            digest, name = line.split('  ')
            if name in checksums or not re.fullmatch('[a-f0-9]{64}', digest):
                raise ValueError('Invalid release checksum')
            checksums[name] = digest
        if set(checksums) != {p.name for p in editions(stage)}:
            raise ValueError('Unexpected release artifacts for this stage')
    def verify_file(path):
        digest = checksums[path.name]
        if verify_only:
            data = path.read_bytes()
        else:
            url = f'{server}/api/packages/waozi/generic/breeze-android/{digest}/{path.name}'
            # The public CDN caches a missing .apk for hours, including the
            # existence check immediately before an upload.
            def download():
                request = Request(url + '?verify=' + uuid4().hex,
                                  headers={'User-Agent': 'Mozilla/5.0 Breeze release'})
                with urlopen(request, timeout=240) as response:
                    return response.read()
            try:
                data = download()
            except HTTPError as error:
                if not upload or error.code != 404:
                    raise
                registry.put_file('waozi', 'breeze-android', digest, path.name, path.read_bytes())
                data = download()
        if sha256(data).hexdigest() != digest:
            raise ValueError(f'Wrong digest for {path.name}')
        if not upload and not verify_only:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        print(digest, path.name, flush=True)
    with ThreadPoolExecutor(max_workers=3) as workers:
        list(workers.map(verify_file, editions(stage)))
    if upload:
        manifest.write_text(''.join(f'{digest}  {name}\n' for name, digest in checksums.items()))


def publish():
    server = os.environ['GITHUB_SERVER_URL'].rstrip('/')
    if (server not in (SERVER, BUILD_SERVER) or os.environ['GITHUB_REPOSITORY'] != REPO
            or os.environ['GITHUB_REF'] != 'refs/heads/master'):
        raise ValueError('Run the Gitea release workflow on master')
    revision = os.environ['GITHUB_SHA']
    if subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip() != revision:
        raise ValueError('Release checkout changed')
    transfer('signed', verify_only=True)
    tag = 'v' + VERSION
    notes = Path('CHANGELOG.md').read_text().split(f'## [{VERSION}] - ', 1)[1].split('\n', 1)[1].split('\n## [', 1)[0].strip()
    token = os.environ['BREEZE_RELEASE_TOKEN']

    def api(method, path, payload=None, attachment=None):
        cmd = ['curl', '--silent', '--show-error', '--fail', '--config', '-', '--request', method,
               f'{server}/api/v1/repos/{REPO}{path}']
        if payload is not None:
            cmd.extend(['--header', 'Content-Type: application/json', '--data-binary', json.dumps(payload)])
        if attachment:
            cmd.extend(['--form', f'attachment=@{attachment}'])
        return json.loads(subprocess.check_output(cmd, input=f'header = "Authorization: token {token}"\n', text=True))

    releases = api('GET', '/releases?limit=50')
    found = next((r for r in releases if r['tag_name'] == tag), None)
    if found is None:
        found = api('POST', '/releases', {'tag_name': tag, 'target_commitish': revision, 'name': 'Inner Breeze ' + VERSION,
                                         'draft': True, 'prerelease': False, 'body': notes})
    if found['target_commitish'] != revision or not found['draft']:
        raise ValueError('Release already published or targets a different commit')
    path = '/releases/' + str(found['id'])
    files = editions('signed') + [Path('android/signed.sha256')]
    existing = {asset['name']: asset for asset in found.get('assets') or []}
    if existing.keys() - {file.name for file in files}:
        raise ValueError('Unexpected draft attachment')
    for file in files:
        asset = existing.get(file.name)
        if asset is None:
            asset = api('POST', path + '/assets?name=' + file.name, attachment=file)
        else:
            with urlopen(asset['browser_download_url'], timeout=180) as response:
                if sha256(response.read()).digest() != sha256(file.read_bytes()).digest():
                    raise ValueError('Draft attachment changed')
        if asset['name'] != file.name or asset['size'] != file.stat().st_size:
            raise ValueError('Incomplete release asset')
    release = api('PATCH', path, {'draft': False})
    if release['draft'] or api('GET', '/tags/' + tag)['commit']['sha'] != revision:
        raise ValueError('Release verification failed')
    print(release['html_url'])


if __name__ == '__main__':
    task = sys.argv[1]
    if task == 'publish':
        publish()
    elif task in ('stage-signed', 'stage-unsigned', 'fetch-signed', 'fetch-unsigned',
                 'stage-bundle', 'fetch-bundle', 'stage-play', 'fetch-play',
                 'stage-chrome', 'fetch-chrome'):
        action, stage = task.split('-')
        transfer(stage, upload=action == 'stage')
    else:
        raise ValueError('Unknown release action')
