"""Submit the reviewed extension using the Chrome Web Store v2 API."""
import json
import os
from pathlib import Path
import re
from time import sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

publisher = os.environ['CHROME_PUBLISHER_ID']
if not re.fullmatch('[a-zA-Z0-9_-]+', publisher):
    raise SystemExit('Configure CHROME_PUBLISHER_ID from the Chrome Web Store developer dashboard')
item = 'lballhghblaenelehneigekpofgcaifa'
version = dict(line.split('=') for line in Path('android/version.properties').read_text().splitlines())['versionName']
package = Path('build') / f'inbe-{version}-chrome.zip'
credentials = urlencode({
    'client_id': os.environ['CHROME_CLIENT_ID'], 'client_secret': os.environ['CHROME_CLIENT_SECRET'],
    'refresh_token': os.environ['CHROME_REFRESH_TOKEN'], 'grant_type': 'refresh_token',
}).encode()
with urlopen('https://oauth2.googleapis.com/token', data=credentials, timeout=30) as response:
    token = json.load(response)['access_token']


def request(method, data=None):
    base = 'https://chromewebstore.googleapis.com/'
    if method == 'upload':
        base += 'upload/'
    url = f'{base}v2/publishers/{publisher}/items/{item}:{method}'
    headers = {'Authorization': 'Bearer ' + token,
               'Content-Type': 'application/zip' if method == 'upload' else 'application/json'}
    try:
        with urlopen(Request(url, data=data, headers=headers), timeout=240) as response:
            result = json.load(response)
    except HTTPError as error:
        raise SystemExit(f'{method} failed with HTTP {error.code}') from None
    if result.get('itemId') != item:
        raise SystemExit('Unexpected Chrome Web Store item')
    return result


status = request('fetchStatus')
for field in ('publishedItemRevisionStatus', 'submittedItemRevisionStatus'):
    revision = status.get(field, {})
    versions = [channel['crxVersion'] for channel in revision.get('distributionChannels', [])]
    print(field, revision.get('state'), versions)
    if version in versions or revision.get('state') in ('PENDING_REVIEW', 'STAGED'):
        raise SystemExit('Check the existing submission before continuing')
if status.get('lastAsyncUploadState') == 'IN_PROGRESS':
    raise SystemExit('An upload is already in progress')
result = request('upload', package.read_bytes())
state = result['uploadState']
for _ in range(30):
    if state != 'IN_PROGRESS':
        break
    sleep(5)
    state = request('fetchStatus')['lastAsyncUploadState']
if state != 'SUCCEEDED' or result.get('crxVersion', version) != version:
    raise SystemExit(f'Check the package upload before publishing ({state})')
result = request('publish', b'{}')
print('Chrome submission', version, result['state'])
if result['state'] not in ('PUBLISHED', 'PENDING_REVIEW'):
    raise SystemExit('Chrome has not accepted the public release')
