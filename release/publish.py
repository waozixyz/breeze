"""Attach the catalog to the existing release tag without replacing any files."""
import json
import os
from pathlib import Path
import subprocess
from assets import channels, digest


def gh(*args):
    return subprocess.check_output(['gh', *args], text=True)


def main():
    tag = os.environ['GITHUB_REF_NAME']
    version = tag[1:]
    repo = os.environ['GITHUB_REPOSITORY']
    base = f'repos/{repo}'
    if json.loads(gh('api', base + '/git/ref/tags/' + tag))['object']['sha'] != os.environ['GITHUB_SHA']:
        raise ValueError('The mirrored tag changed')
    hashes = {name: checksum for checksum, name in (line.split() for line in
              Path('release/assets.sha256').read_text().splitlines())}
    if hashes.keys() != set(channels(version).values()) | {'appcast.json'}:
        raise ValueError('Incomplete release catalog')
    files = {p.name: p for p in Path('dist').iterdir()}
    if {name: digest(path) for name, path in files.items()} != hashes:
        raise ValueError('Build artifacts differ from the approved files')
    files['signed.sha256'] = Path('android/signed.sha256')
    hashes['signed.sha256'] = digest(files['signed.sha256'])
    notes = Path('CHANGELOG.md').read_text().split(f'## [{version}] - ', 1)[1].split('\n', 1)[1].split('\n## [', 1)[0].strip()
    matches = [item for item in json.loads(gh('api', base + '/releases?per_page=100')) if item['tag_name'] == tag]
    if not matches:
        gh('release', 'create', tag, '--draft', '--verify-tag', '--title', 'Inner Breeze ' + version, '--notes', notes)
    release = json.loads(gh('release', 'view', tag, '--json', 'databaseId,isDraft,assets'))
    existing = {item['name']: item['digest'] for item in release['assets']}
    for name, checksum in hashes.items():
        if name in existing and existing[name] != 'sha256:' + checksum:
            raise ValueError('Release already has different content for ' + name)
    missing = [str(path) for name, path in files.items() if name not in existing]
    if missing:
        gh('release', 'upload', tag, *missing)
    remote = json.loads(gh('api', base + '/releases/' + str(release['databaseId'])))
    uploaded = {item['name']: item['digest'] for item in remote['assets'] if item['state'] == 'uploaded'}
    if any(uploaded.get(name) != 'sha256:' + checksum for name, checksum in hashes.items()):
        raise ValueError('Uploaded release is incomplete')
    if remote['draft']:
        gh('release', 'edit', tag, '--draft=false', '--latest')
    print(gh('release', 'view', tag, '--json', 'url,isDraft'))


if __name__ == '__main__':
    main()
