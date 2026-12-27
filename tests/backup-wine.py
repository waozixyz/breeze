"""Exercise the current Lists archive and Windows dialogs in an isolated Wine prefix.

    mkdir -p build/breeze-wine-test
    ../../ziran/ziran/zx2exe tests/backup-windows.tsx -o build/breeze-wine-test/recovery.exe
    x86_64-w64-mingw32-gcc -Wall -Wextra -Werror tests/backup-dialog.c -o build/breeze-wine-test/dialog.exe -luser32
    install -m 600 "$(x86_64-w64-mingw32-gcc -print-file-name=libwinpthread-1.dll)" build/breeze-wine-test/
    ../../ziran/ziran/tools/private-app python3 tests/backup-wine.py
"""
import json
import os
from pathlib import Path
import subprocess as sp
import tempfile
import zipfile

assert os.environ['HARMONY_DESKTOP_RECOVERY'] == '0'
assert os.environ['DISPLAY'].split('.')[0] != ':0'
home = Path.home()
assert home.parent == Path(os.environ['XDG_DATA_HOME']).parent
prefix = home / 'wine-breeze'
prefix.mkdir()
# Debian Wine 10 frees the TMPDIR environment string when /run/user is isolated.
os.environ.pop('TMPDIR', None)
os.environ.update(WINEPREFIX=str(prefix), WINEARCH='win64', WINEDEBUG='-all',
                  WINEDLLOVERRIDES='mscoree,mshtml,winedbg.exe=')

with tempfile.TemporaryDirectory(prefix='wine-', dir='/tmp') as sockets:
    # Debian's Wine uses this file for the per-prefix server directory name.
    marker = prefix / 'wineserver'
    marker.write_text(Path(sockets).name)
    marker.chmod(0o400)
    try:
        sp.run(['wineboot', '-i'], timeout=75, check=True)
        app = sp.Popen(['wine', 'build/breeze-wine-test/recovery.exe'], stdout=sp.PIPE)
        try:
            sp.run(['wine', 'build/breeze-wine-test/dialog.exe'], check=True, timeout=60)
            # Only the successful restore and duplicate check close the window.
            output, _ = app.communicate(timeout=15)
            assert app.returncode == 0 and b'Windows picker round trip passed' in output, output[-500:]
            with zipfile.ZipFile(prefix / 'drive_c' / 'Breeze.zip') as archive:
                rows = json.loads(archive.read('lists/lists.json'))
                assert rows['version'] == 2 and rows['tasks'][0]['updated_at'] == 1750000000
            print('PASS Wine Save, Open, Lists timestamps, deletion and restore')
        finally:
            if app.poll() is None:
                app.terminate()
                app.wait(timeout=10)
    finally:
        sp.run(['wineserver', '-k'], timeout=10)
        sp.run(['wineserver', '-w'], timeout=10)
