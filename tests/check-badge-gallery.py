"""Build tests/badge-gallery.test.tsx, then run this under tools/private-app with its binary."""
import json
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile
import time

assert os.environ['HARMONY_DESKTOP_RECOVERY'] == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
assert Path(os.environ['XDG_DATA_HOME']).parent == Path.home().parent


def mouse(*args):
    return sp.check_output(['xdotool', *map(str, args)], timeout=10, text=True).strip()


def click(box):
    assert box['width'] >= 40 and box['height'] >= 40, box
    mouse('mousemove', '--window', window, box['x'] + box['width']//2,
          box['y'] + box['height']//2, 'click', 1)


def wait(check):
    end = time.monotonic() + 8
    state = {}
    while time.monotonic() < end:
        assert app.poll() is None, app.returncode
        lines = [line for line in log.read_text().splitlines() if line.startswith('GALLERY ')]
        if lines and lines[-1].endswith('}'):
            state = json.loads(lines[-1][8:])
            if check(state):
                return state
        time.sleep(.08)
    raise AssertionError((state.get('tab'), state.get('rows'), state.get('scroll'), list(state)))


with tempfile.TemporaryDirectory() as folder:
    log = Path(folder) / 'events'
    with log.open('w') as output:
        app = sp.Popen(['stdbuf', '-oL', sys.argv[1]], stdout=output)
    try:
        window = mouse('search', '--sync', '--onlyvisible', '--name', '^Private badge gallery$')
        grid = wait(lambda s: s['rows'] == 60 and 'first' in s)
        assert grid['first']['y'] == grid['fourth']['y'] < grid['fifth']['y']
        click(grid["locked"])
        click(wait(lambda s: "back" in s)["back"])
        grid = wait(lambda s: "back" not in s and "first" in s)
        click(grid['first'])
        detail = wait(lambda s: 'back' in s)
        assert detail['back']['y'] == grid['close']['y']
        mouse('key', 'Escape')
        wait(lambda s: 'back' not in s and 'first' in s)
        mouse('mousemove', '--window', window, 185, 400, 'click', '--repeat', 24, '--delay', 24, 5)
        grid = wait(lambda s: s['last']['y'] + s['last']['height'] <= s['scroll']['y'] + s['scroll']['height'])
        click(grid['last'])
        detail = wait(lambda s: 'back' in s)
        click(detail['back'])
        restored = wait(lambda s: 'back' not in s and 'last' in s)
        assert restored['scroll']['scrollY'] == grid['scroll']['scrollY'] > 0
        for group in ['habits', 'diary']:
            click(restored['habitTab' if group == 'habits' else 'diaryTab'])
            restored = wait(lambda s: s['rows'] == 20 and group in s)
            assert restored['scroll']['scrollY'] == 0
            click(restored[group])
            click(wait(lambda s: 'back' in s)['back'])
            restored = wait(lambda s: 'back' not in s and group in s)
        click(restored['close'])
        profile = wait(lambda s: s['tab'] == '' and s['rows'] == 0)
        for before, after in [('dew', 'gallery'), ('gallery', 'data'), ('data', 'reminders')]:
            gap = profile[after]['y'] - profile[before]['y'] - profile[before]['height']
            assert gap >= 8, (before, after, gap)
        print('PASS 100 badges, tabs, scrolling, detail, Back, Escape and close')
    finally:
        app.terminate()
        app.wait(timeout=10)
