"""Drive the production shell, then verify the chosen card on the next cold open."""
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import time

launch = runpy.run_path(str(Path(__file__).with_name('launch-state.py')))
root = launch['root']
image = Path(sys.argv[1]).resolve()


def exercise(profile, env, mode):
    store = profile / 'ziran'
    (store / 'breeze/isolated-launch').write_text(mode)
    saved, = (store / 'practice').glob('*home-cards-v1.json')
    output = profile / (mode + '.log')
    with output.open('wb') as log:
        app = subprocess.Popen(['../../ziran/ziran/tools/refuse-user-data', 'unshare', '-Urn',
                                'stdbuf', '-oL', str(image)], cwd=root, env=env,
                               stdout=log, stderr=subprocess.STDOUT)
        try:
            def expect(card):
                for _ in range(100):
                    time.sleep(.08)
                    text = output.read_text()
                    assert app.poll() is None, text[-1200:]
                    rows = [line.split('Practice layout ')[1] for line in text.splitlines()
                            if line.startswith('Practice layout ')]
                    if rows:
                        current, tab, stage, yoga = json.loads(rows[-1])
                        cards = json.loads(saved.read_text())
                        if (current == 'practice-start-' + card and cards[0] == card
                                and cards[2:] == ['sunsalutation', 'taichi', 'workout-short']
                                and (card == 'taichi' or cards[1] == card)):
                            return tab, stage, yoga
                raise AssertionError((card, saved.read_text(), text[-1200:]))

            def mouse(*args):
                subprocess.run(['xdotool', *map(str, args)], env=env, check=True, timeout=5)

            def click(box):
                mouse('mousemove', box['x'] + box['width'] // 2,
                      box['y'] + box['height'] // 2, 'click', 1)

            if mode == 'reopen':
                expect('patterns')
                print('PASS first restored card after restart', flush=True)
                return
            tab, _, yoga = expect('taichi')
            click(yoga)
            # Leave before the delayed warmup. No pending Yoga write may win later.
            click(tab)
            _, stage, _ = expect('meditation')
            for direction, card in [(1, 'whm'), (-1, 'meditation'), (-1, 'patterns')]:
                time.sleep(.55)
                x = stage['x'] + stage['width'] // 2
                y = stage['y'] + stage['height'] // 2
                step = direction * (stage['width'] // 4)
                mouse('mousemove', x - step, y, 'mousedown', 1, 'sleep', '.08',
                      'mousemove', x, y, 'sleep', '.08', 'mousemove', x + step, y, 'mouseup', 1)
                _, stage, _ = expect(card)
                print('PASS hosted swipe and durable selection', card, flush=True)
        finally:
            launch['stop'](app)


with tempfile.TemporaryDirectory(prefix='hosted-swipe-') as directory:
    profile = Path(directory)
    launch['seed'](profile / 'ziran')
    env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0', XMODIFIERS='@im=none',
               ZIRAN_ASSETS_BESIDE_EXECUTABLE='1')
    for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
        env.pop(key, None)
    for key in ('HOME', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME',
                'XDG_RUNTIME_DIR', 'XDG_STATE_HOME', 'ZX_NAMESPACE_ROOT'):
        env[key] = directory
    display = subprocess.Popen(['Xvfb', '-displayfd', '1', '-screen', '0', '360x800x24',
                                '-nolisten', 'tcp'], env=env, stdout=subprocess.PIPE, text=True)
    try:
        env['DISPLAY'] = ':' + str(int(display.stdout.readline()))
        exercise(profile, env, 'swipe')
        exercise(profile, env, 'reopen')
    finally:
        launch['stop'](display)
