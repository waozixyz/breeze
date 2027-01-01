"""Earn badges in the production shell on a private display, look at them and tap them.

    python3 tests/badge-alert.py [--image BINARY] [--pictures DIRECTORY] [CASE...]

Every case has a new HOME, its own display and no network. --pictures also keeps pictures of the
private window, --image runs a fixture that was built before. Without a CASE all of them run.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import select
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parents[1]
ALERT, OPEN, NAME = ('practice-achievement-' + part for part in ('alert', 'open', 'name'))
ONE = [{'at': 2, 'activity': 0}, {'at': 10, 'activity': 1}]
phone = {'size': (720, 1560), 'dpi': 192}
large = {'size': (1080, 2400), 'dpi': 288}
# Three badges at once: a first practice, a first pattern and the box pattern.
THREE = [{'at': 2, 'activity': 3, 'item': 'box'}]


class Session:
    """The fixture on a display of its own, with what it reports."""

    def __init__(self, image, steps, *, size, dpi, dark=False, language='', font=None, still=False, field=False):
        self.folder = tempfile.TemporaryDirectory(prefix='breeze-badge-')
        data = Path(self.folder.name)
        store = data / 'ziran/breeze'
        store.mkdir(parents=True)
        (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
        (store / 'isolated-badge-alert').write_text(
            json.dumps({'language': language, 'field': field, 'steps': steps}))
        settings = data / 'gtk-3.0'
        settings.mkdir()
        (settings / 'settings.ini').write_text(
            f'[Settings]\ngtk-font-name=Sans {font or 10.5}\ngtk-enable-animations={int(not still)}\n')
        env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0', XMODIFIERS='@im=none',
                   GTK_THEME='Adwaita:dark' if dark else 'Adwaita', ZIRAN_FRAME_TIMING='1', ZIRAN_ASSETS_BESIDE_EXECUTABLE='1')
        for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
            env.pop(key, None)
        for key in ('HOME', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_RUNTIME_DIR'):
            env[key] = str(data)
        self.scale = dpi / 96
        self.display = subprocess.Popen(
            ['Xvfb', '-displayfd', '1', '-screen', '0', '%dx%dx24' % size, '-noreset', '-nolisten', 'tcp'],
            env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        env['DISPLAY'] = ':' + str(int(self.display.stdout.readline()))
        self.env = env
        subprocess.run(['xrdb', '-merge'], input=f'Xft.dpi: {dpi}\n', text=True, env=env, check=True)
        self.app = subprocess.Popen(
            ['../../ziran/ziran/tools/refuse-user-data', 'unshare', '-Urn', 'stdbuf', '-oL', str(image)],
            cwd=root, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        self.first_badge_step = None
        self.pending, self.state, self.output = b'', {'step': 0, 'screen': '', 'visible': {}}, []
        try:
            self.window = self.run('xdotool', 'search', '--sync', '--onlyvisible', '--name', '^Breeze badge alert$')
            self.run('xdotool', 'windowmove', self.window, 0, 0, 'windowsize', self.window, *size)
        except subprocess.SubprocessError:
            self.__exit__()
            raise

    def run(self, *command):
        return subprocess.run([str(part) for part in command], env=self.env, check=True, timeout=30,
                              stdout=subprocess.PIPE, text=True).stdout.strip()

    def read(self, seconds):
        if select.select([self.app.stdout], [], [], seconds)[0]:
            chunk = os.read(self.app.stdout.fileno(), 65536)
            assert chunk, 'The app ended: ' + '\n'.join(self.output[-8:])
            *lines, self.pending = (self.pending + chunk).split(b'\n')
            for line in lines:
                line = line.decode(errors='replace')
                if line.startswith('ALERT '):
                    self.state = json.loads(line[6:])
                    if self.first_badge_step is None and ALERT in self.state['visible']:
                        self.first_badge_step = self.state['step']
                else:
                    self.output.append(line)

    def wait(self, check, what, seconds=40):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            if check(self.state):
                return self.state
            self.read(.05)
        raise AssertionError(f'{what}: {self.state} {self.output[-5:]}')

    def shown(self, seconds=40):
        return self.wait(lambda s: ALERT in s['visible'], 'no badge', seconds)['visible']

    def gone(self, seconds=12):
        self.wait(lambda s: ALERT not in s['visible'], 'the badge stays', seconds)

    def watch(self, seconds):
        """Every state that is reported in this time."""
        states, end = [self.state], time.monotonic() + seconds
        while time.monotonic() < end:
            before = self.state
            self.read(.05)
            if self.state is not before:
                states.append(self.state)
        return states

    def tap(self, box):
        self.run('xdotool', 'mousemove', round((box['x'] + box['width'] / 2) * self.scale),
                 round((box['y'] + box['height'] / 2) * self.scale), 'click', 1)

    def redraws(self, seconds):
        """How often the app rebuilds or lays out its page in this time."""
        self.watch(.2)
        before = len(self.output)
        self.watch(seconds)
        return [line for line in self.output[before:] if 'rebuild' in line or 'layout' in line]

    def picture(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.run('import', '-window', self.window, path)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        for process in (self.app, self.display):
            process.terminate()
            try:
                process.wait(10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        self.folder.cleanup()


def look(name, steps=ONE, **options):
    """Pictures of the first stack and, with ONE, of the single badge that follows it."""
    def case(image, pictures):
        with Session(image, steps, **options) as app:
            for part in ('several', 'one') if steps is ONE else ('badge',):
                app.shown()
                time.sleep(.9)
                app.read(0)
                if pictures:
                    app.picture(pictures / f'{name}-{part}.png')
                app.gone()
    return case


def inside(box, size, dpi):
    width, height = (side / dpi * 96 for side in size)
    return box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= width and box['y'] + box['height'] <= height


def edge(name, steps, start=False, **options):
    """A picture in an unusual window, where the badge has to stay small and in its corner."""
    def case(image, pictures):
        with Session(image, steps, **options) as app:
            app.shown()
            # The badge grows into its place first.
            app.watch(.9)
            box = app.state['visible'][OPEN]
            if pictures:
                app.picture(pictures / f'{name}.png')
            width = options['size'][0] / options['dpi'] * 96
            assert inside(box, options['size'], options['dpi']) and box['width'] <= 148 and box['height'] <= 80, box
            side = box['x'] if start else width - box['x'] - box['width']
            assert abs(side - 8) <= 1 and box['y'] <= 8, box
            app.gone()
    return case


def tap(image, pictures):
    """A tap opens the page of that badge in the gallery; Back leads to its collection."""
    with Session(image, ONE, **phone) as app:
        app.shown()
        app.gone()
        app.tap(app.shown()[OPEN])
        state = app.wait(lambda s: 'badge-detail' in s['visible'], 'no badge page')
        assert ALERT not in state['visible'] and (state['tab'], state['page']) == ('profile', 'account'), state
        time.sleep(1)
        app.read(0)
        if pictures:
            app.picture(pictures / 'tap-opens-its-page.png')
        app.tap(state['visible']['badge-back'])
        app.wait(lambda s: 'badge-detail' not in s['visible'] and 'badge-close' in s['visible'], 'no collection')


def lasts(image, _):
    """A badge leaves by itself after about three seconds and moves nothing on the page."""
    with Session(image, ONE, **phone) as app:
        app.shown()
        app.gone()
        before = app.state['visible']
        app.shown()
        start, during = time.monotonic(), app.state['visible']
        app.gone()
        took = time.monotonic() - start
        assert 2.8 <= took <= 4, took
        for name in ('practice-results-done', 'practice-mood-1', 'practice-mood-5'):
            assert during[name] == app.state['visible'][name], (name, before, during)


def corner(image, _):
    """Beside the badge, touches and keys reach what is below."""
    with Session(image, ONE, field=True, **phone) as app:
        field = app.wait(lambda s: 'fixture-field' in s['visible'], 'no field')['visible']['fixture-field']
        app.tap({**field, 'width': 40})
        app.run('xdotool', 'type', '--delay', 60, 'ab')
        app.wait(lambda s: s['typed'] == 'ab', 'nothing typed before')
        badge = app.shown()
        app.run('xdotool', 'type', '--delay', 60, 'cd')
        app.wait(lambda s: s['typed'] == 'abcd', 'the badge took the focus')
        app.gone()
        app.tap({'x': 340, 'y': 500, 'width': 2, 'height': 2})
        badge = app.shown()
        # Within the box of the badge, but beside its picture and name.
        gap = {'x': badge[ALERT]['x'] + 4, 'y': badge[OPEN]['y'] + 8, 'width': 2, 'height': 2}
        assert gap['x'] + 2 < badge[OPEN]['x'], badge
        app.tap(gap)
        app.run('xdotool', 'key', 'End')
        app.run('xdotool', 'type', '--delay', 60, 'e')
        app.wait(lambda s: s['typed'] == 'abcde', 'the badge blocks its surroundings')
        assert OPEN in app.state['visible']


def waits(image, _):
    """A badge waits until a practice is over."""
    steps = [{'at': 2, 'activity': 0}, {'at': 2, 'go': 'start'}, {'at': 7, 'go': 'leave'}]
    with Session(image, steps, **phone) as app:
        app.wait(lambda s: s['screen'] == 'runner', 'no practice')
        states = app.watch(4)
        assert all(ALERT not in s['visible'] for s in states if s['screen'] == 'runner')
        app.shown(8)
        assert app.state['screen'] == 'home'


def setting(image, _):
    """The setting turns badges off, and those of that time don't come later."""
    steps = [{'at': 1, 'go': 'off'}, {'at': 3, 'activity': 0}, {'at': 7, 'go': 'on'}, {'at': 11, 'activity': 1}]
    with Session(image, steps, **phone) as app:
        # The fourth step and its badge can arrive in a single read. Check
        # the first visible badge across every line, including batched ones.
        app.shown()
        assert app.first_badge_step == 4, (app.first_badge_step, app.state)


def idle(image, _):
    """Without a badge nothing is drawn for it."""
    with Session(image, ONE, **phone) as app:
        app.shown()
        app.gone()
        app.shown()
        app.gone()
        # Include the first quiet second, when the shell would prepare other tabs.
        assert app.state['screen'] == 'results', app.state
        redraws = app.redraws(6)
        assert not redraws, redraws


cases = {
    'phone-light': look('720x1560-light', **phone),
    'phone-dark': look('720x1560-dark', dark=True, **phone),
    'large-light': look('1080x2400-light', **large),
    'large-dark': look('1080x2400-dark', dark=True, **large),
    'three': edge('three-badges', THREE, **phone),
    'narrow': edge('narrow-320', THREE, size=(640, 1136), dpi=192),
    'landscape': edge('landscape-short', THREE, size=(1560, 720), dpi=192),
    'large-text': edge('large-text', THREE, font=18, **phone),
    'long-name': edge('long-name-spanish', THREE, language='es', **phone),
    'long-name-dark': edge('long-name-russian', [{'at': 2, 'activity': 0}], language='ru', dark=True, **phone),
    'right-to-left': edge('right-to-left', THREE, start=True, language='ar', **phone),
    'reduced-motion': edge('reduced-motion', THREE, still=True, **phone),
    'habits': edge('on-habits', [{'at': 2, 'activity': 0}, {'at': 2, 'go': 'habits'}], **phone),
    'tap': tap,
    'lasts': lasts,
    'corner': corner,
    'waits': waits,
    'setting': setting,
    'idle': idle,
}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--image', type=Path)
    parser.add_argument('--pictures', type=Path)
    parser.add_argument('case', nargs='*', choices=[[], *cases])
    args = parser.parse_args()
    built = args.image.resolve() if args.image else root / 'build/badge-alert/fixture'
    if not args.image:
        built.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['../../ziran/ziran/ziran', 'build', 'tests/badge-alert.test.tsx',
                        '--target', 'native', '-o', built], cwd=root, check=True)
        subprocess.run(['python3', '../practice/figure/pack-models.py', 'assets/figure',
                        built.parent / 'assets/figure'], cwd=root, check=True)
    failed = []
    with ThreadPoolExecutor(3) as pool:
        running = {name: pool.submit(cases[name], built, args.pictures) for name in args.case or cases}
        for name, result in running.items():
            error = result.exception()
            print(f'FAIL {name}: {error!r}' if error else f'PASS {name}', flush=True)
            failed += [name] if error else []
    raise SystemExit(1 if failed else 0)
