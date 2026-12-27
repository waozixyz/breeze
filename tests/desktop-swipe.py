"""Exercise the installed Practice carousel with X11 input and isolated guest data."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parents[1]
tools = root.parents[1] / 'ziran/ziran/tools'
env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0')
for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
    env.pop(key, None)
env.setdefault('ZIRAN_APPS_ROOT', str(Path(env.get('XDG_DATA_HOME') or
                                            Path.home() / '.local/share') / 'ziran/apps'))


def stop(process):
    process.terminate()
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


with tempfile.TemporaryDirectory(prefix='breeze-swipe-') as temporary:
    data = Path(temporary)
    for key in ('HOME', 'XDG_DATA_HOME', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME',
                'XDG_RUNTIME_DIR', 'XDG_STATE_HOME', 'ZX_NAMESPACE_ROOT'):
        env[key] = temporary
    store = data / 'ziran/breeze'
    store.mkdir(parents=True)
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    with subprocess.Popen(['Xvfb', '-displayfd', '1', '-screen', '0', '1280x900x24',
                           '-nolisten', 'tcp'], env=env, stdout=subprocess.PIPE, text=True) as display:
        try:
            env['DISPLAY'] = ':' + str(int(display.stdout.readline()))

            def xdo(*args):
                return subprocess.check_output(['xdotool', *map(str, args)], env=env,
                                               timeout=15, text=True).strip()

            with subprocess.Popen([tools / 'refuse-user-data', 'unshare', '-Urn',
                                   tools / 'open-app', 'breeze'], env=env) as app:
                try:
                    window = xdo('search', '--sync', '--onlyvisible', '--name', '^Inner Breeze$').splitlines()[0]
                    time.sleep(2)

                    def swipe(start, end, expected):
                        xdo('mousemove', '--window', window, start, 230, 'mousedown', 1,
                            'sleep', '.08', 'mousemove', '--window', window, (start + end) // 2, 230,
                            'sleep', '.08', 'mousemove', '--window', window, end, 230, 'mouseup', 1)
                        for _ in range(50):
                            time.sleep(.1)
                            if any(json.loads(path.read_text())[0] == expected
                                   for path in (data / "ziran/practice").glob('*home-cards-v1.json')):
                                print('PASS installed desktop swipe to', expected, flush=True)
                                return
                        raise AssertionError(f'Drag {start} to {end} did not select {expected}')

                    swipe(710, 410, 'meditation')
                    swipe(410, 710, 'whm')
                finally:
                    stop(app)
        finally:
            stop(display)
