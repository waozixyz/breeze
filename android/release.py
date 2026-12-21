"""Record the SHA-256 manifests of verified release files.

GitHub builds, signs and publishes the platform packages. The release timer
downloads them, verifies them and records their digests here before it tags
the version; no platform binary is stored on Gitea.
"""
from hashlib import sha256
from pathlib import Path
import re
import sys

VERSION = dict(line.split('=', 1) for line in Path('android/version.properties').read_text().splitlines())['versionName']
if not re.fullmatch(r'\d+\.\d+\.\d+', VERSION):
    raise ValueError('Invalid release version')
STAGES = ('signed', 'unsigned', 'bundle', 'play', 'chrome')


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


def record(stage):
    lines = []
    for path in editions(stage):
        with path.open('rb') as stream:
            digest = sha256(stream.read()).hexdigest()
        lines.append(f'{digest}  {path.name}\n')
        print(digest, path.name, flush=True)
    Path(f'android/{stage}.sha256').write_text(''.join(lines))


if __name__ == '__main__':
    task = sys.argv[1] if len(sys.argv) == 2 else ''
    action, _, stage = task.partition('-')
    if action != 'record' or stage not in STAGES:
        raise SystemExit('usage: release.py record-{' + ','.join(STAGES) + '}')
    record(stage)
