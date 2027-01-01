"""Check Omega's release prerequisites without touching version files or starting a release."""
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess

from sdk_pins import check_toolchain, required_modules

root = Path(__file__).resolve().parents[1]
tools = ('git', 'gh', 'aapt', 'zipalign', 'apksigner', 'jarsigner', 'keytool', 'fdroid', 'unzip', 'systemctl')
missing = [name for name in tools if not shutil.which(name)]
if missing:
    raise SystemExit('Missing release tools: ' + ', '.join(missing))

# The timer resolves the pinned SDK independently of a developer's build shell.
os.environ.pop('BREEZE_ZIRAN', None)
scanner = runpy.run_path(str(root / 'android/check-distribution.py'))
sdk = scanner['release_sdk']()
if not os.access(sdk, os.X_OK):
    raise SystemExit(f'The pinned SDK is not executable at {sdk}')
packages = json.loads((root / 'ziran.lock').read_text())['packages']
try:
    check_toolchain(sdk.parent)
    required_modules(sdk.parent, 'HEAD', packages)
except ValueError as error:
    raise SystemExit(f'Release SDK mismatch: {error}') from None
if subprocess.run(['systemctl', '--user', 'is-active', '--quiet', 'breeze-release.timer']).returncode:
    raise SystemExit('The Inner Breeze release timer is inactive')
# Import the same scanner dependencies as the release verifier, without running a scan.
runpy.run_path(str(root / 'android/check-fdroid.py'))
print(f'Release tools and timer available. Pinned SDK: {sdk.resolve()}')
