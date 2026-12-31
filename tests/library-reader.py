"""Exercise the reader in an isolated Breeze guest on a private X11 display.

From Breeze, run TMPDIR=/tmp python3 tests/library-reader.py. private-app
needs a short temporary path outside the home directory for its sockets.
Library was retired from Apps in ba63612d6. Only this fixture links it.
"""
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
SDK = ROOT.parents[1] / 'ziran/ziran'


def drive(image):
    store = Path(os.environ['XDG_DATA_HOME']) / 'ziran/breeze'
    if store.parent.parent.parent != image.parent / 'sandbox':
        raise RuntimeError('Expected a fresh private-app profile')
    store.mkdir(parents=True)
    (store / 'isolated-library').write_text('1')
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    app = subprocess.Popen(['stdbuf', '-oL', image], stdout=subprocess.PIPE, bufsize=0,
                           env=dict(os.environ, ZIRAN_ASSETS_BESIDE_EXECUTABLE='1'))
    state = {}
    pending = b''

    def read_frame(deadline):
        nonlocal pending, state
        while time.monotonic() < deadline:
            if b'\n' not in pending:
                if not select.select([app.stdout], [], [], .1)[0]:
                    continue
                chunk = os.read(app.stdout.fileno(), 16384)
                if not chunk:
                    raise RuntimeError(f'Reader stopped unexpectedly ({app.poll()})')
                pending += chunk
                continue
            line, pending = pending.split(b'\n', 1)
            if line.startswith(b'BREEZE_STATE '):
                state = json.loads(line.split(b' ', 1)[1])
                return True
        return False

    def wait(description, until):
        deadline = time.monotonic() + 12
        while not until():
            if not read_frame(deadline):
                raise AssertionError(f'{description} timed out, last state {state}')

    def xdo(*args):
        return subprocess.check_output(['xdotool', *map(str, args)], text=True, timeout=4).strip()

    def click(x, y):
        xdo('mousemove', '--window', window, round(x), round(y), 'click', 1)

    def press(element):
        wait(element, lambda: element in state.get('visible', {}))
        r = state['visible'][element]
        click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)

    def unchanged(label, action):
        fields = ('reading', 'opening', 'index', 'chapter', 'offset', 'panel', 'revision', 'tab', 'page')
        before = {k: state[k] for k in fields}
        action()
        deadline = time.monotonic() + .55
        while read_frame(deadline):
            assert all(state[k] == v for k, v in before.items()), (label, before, state)
        assert app.poll() is None, label

    def backdrop():
        r = state['visible']['library-reader']
        # The fixture narrows the normally full-window reader for this input.
        x = 8 if r['x'] > 8 else width - 8
        assert 0 <= x < width and (x < r['x'] or x >= r['x'] + r['width']), r
        click(x, height // 2)

    try:
        wait('local guest', lambda: state.get('owner') and 'fixture-library' in state['visible'])
        window = xdo('search', '--onlyvisible', '--name', 'Breeze isolated Library reader').splitlines()[-1]
        xdo('windowfocus', '--sync', window)
        geometry = dict(row.split('=', 1) for row in xdo('getwindowgeometry', '--shell', window).splitlines())
        width, height = int(geometry['WIDTH']), int(geometry['HEIGHT'])
        press('fixture-library')
        press('library-book-0')
        wait('reader opens', lambda: state['reading'] and not state['opening'] and
             state['pages'] > 1 and 'library-page' in state['visible'])
        unchanged('Enter', lambda: xdo('key', 'Return'))
        unchanged('backdrop', backdrop)
        previous = state['index']
        xdo('key', 'Right')
        wait('arrow turns one page', lambda: state['index'] == previous + 1)
        unchanged('Enter after page turn', lambda: xdo('key', 'Return'))
        press('library-tool-contents')
        wait('contents', lambda: state['panel'] == 'contents')
        unchanged('contents Enter', lambda: xdo('key', 'Return'))
        unchanged('contents backdrop', backdrop)
        xdo('key', 'Escape')
        wait('close contents only', lambda: not state['panel'] and state['reading'])
        xdo('key', 'Escape')
        wait('return to shelf', lambda: not state['reading'] and 'library-reader' not in state['visible']
             and 'library-book-0' in state['visible'])
        assert state['index'] == previous + 1
        print('PASS Enter and outside clicks leave the reader open, Right turns a page, Escape closes contents then reader')
    finally:
        app.terminate()
        try:
            app.wait(timeout=3)
        except subprocess.TimeoutExpired:
            app.kill()
            app.wait()


def main():
    if len(sys.argv) == 2:
        drive(Path(sys.argv[1]))
        return
    with tempfile.TemporaryDirectory(prefix='reader-') as tmp:
        image = Path(tmp) / 'library-reader'
        subprocess.run([SDK / 'ziran', 'build', 'tests/library-reader.test.tsx', '--target', 'native',
                        '-o', image], cwd=ROOT, check=True)
        subprocess.run(['python3', '../practice/figure/pack-models.py', 'assets/figure',
                        image.parent / 'assets/figure'], cwd=ROOT, check=True)
        subprocess.run([SDK / 'tools/private-app', '--folder', image.parent / 'sandbox',
                        sys.executable, Path(__file__).resolve(), image], cwd=ROOT, check=True, timeout=75)


if __name__ == '__main__':
    main()
