"""Submit the reviewed extension to the existing Chrome Web Store item."""
import json
import os
from pathlib import Path
from time import sleep
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

item = 'lballhghblaenelehneigekpofgcaifa'
version = dict(line.split('=') for line in Path('android/version.properties').read_text().splitlines())['versionName']
package = Path('build') / f'inbe-{version}-chrome.zip'
credentials = urlencode({
    'client_id': os.environ['CHROME_CLIENT_ID'], 'client_secret': os.environ['CHROME_CLIENT_SECRET'],
    'refresh_token': os.environ['CHROME_REFRESH_TOKEN'], 'grant_type': 'refresh_token',
}).encode()
with urlopen('https://oauth2.googleapis.com/token', data=credentials, timeout=30) as response:
    token = json.load(response)['access_token']


def request(method, path, data=None):
    headers = {'Authorization': 'Bearer ' + token, 'x-goog-api-version': '2'}
    if method == 'PUT':
        headers['Content-Type'] = 'application/zip'
    req = Request('https://www.googleapis.com/' + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=240) as response:
            return json.load(response)
    except HTTPError as error:
        raise SystemExit(f'Chrome Web Store {method} failed with HTTP {error.code}') from None


path = 'chromewebstore/v1.1/items/' + item
status = request('GET', path + '?projection=DRAFT')
if status.get('id') != item or status.get('uploadState') == 'IN_PROGRESS':
    raise SystemExit('Verify the current listing and draft before uploading')
print('Verified existing Chrome Web Store item', item)
result = request('PUT', 'upload/' + path, package.read_bytes())
for _ in range(30):
    if result.get('uploadState') != 'IN_PROGRESS':
        break
    sleep(5)
    result = request('GET', path + '?projection=DRAFT')
if result.get('id') != item or result.get('uploadState') != 'SUCCESS':
    raise SystemExit('Chrome upload was not accepted: ' + str(result.get('uploadState')))
result = request('POST', path + '/publish', b'')
print('Chrome submission', version, result.get('status'))
if 'OK' not in result.get('status', []):
    raise SystemExit('Check the Chrome submission in the dashboard before retrying')
