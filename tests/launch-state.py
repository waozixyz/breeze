"""Check saved local choices in the production shell's very first frame.

Uses real scalar/document storage, a synthetic profile, a private Xvfb display
and a network namespace. Does not access devices or the owner's profile.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parents[1]


def encoded(value):
    return json.dumps(value, separators=(',', ':'))


def seed(store, migrated=False):
    """Seed only the isolated store passed by the test or AVD fixture driver."""
    breeze = store / 'breeze'
    practice = store / 'practice'
    breeze.mkdir(parents=True, exist_ok=True)
    practice.mkdir(parents=True, exist_ok=True)
    (breeze / 'isolated-launch').write_text('1')
    (breeze / 'guide').write_text(encoded({'version': 1, 'step': 3, 'done': True}))
    local_user = 'launch-fixture' if migrated else 'breeze.guest'
    launcher_key = 'local-' + (local_user if migrated else 'guest')
    with sqlite3.connect(breeze / 'data.db') as db:
        db.execute('CREATE TABLE IF NOT EXISTS app_state('
                   'instance TEXT NOT NULL,key TEXT NOT NULL,kind INTEGER NOT NULL,'
                   'value INTEGER NOT NULL,text TEXT,PRIMARY KEY(instance,key)) WITHOUT ROWID')
        db.execute('INSERT OR REPLACE INTO app_state VALUES(?,?,?,?,?)',
                   ('main', 'launcher-' + launcher_key, 1, 0,
                    encoded({'pins': ['diary', 'habits', 'practice', 'lists'], 'grid': False})))
    if migrated:
        receipt = {'version': 1, 'user': local_user, 'owner': '', 'node': '',
                   'syncEnabled': False, 'settings': {'exercise_type': '4'}}
        (breeze / 'legacy-android-v1.history.json').write_text(encoded(receipt))
        for name in ('legacy-android-v2.profile-awards.json',
                     'legacy-android-v1.practice-alerts.json',
                     'legacy-v1.diary.json', 'legacy-v1.habits.json'):
            (breeze / name).write_text('{"version":1}')
    else:
        scope = 'practice.scope:' + encoded(['', '', local_user])
        prefix = hashlib.sha256(encoded([scope, 'home']).encode()).hexdigest()
        (practice / ('account-' + prefix + '-home-cards-v1.json')).write_text(
            encoded(['taichi', 'meditation', 'sunsalutation', 'taichi', 'workout-short']))


def stop(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


def run(image, artifacts, migrated):
    with tempfile.TemporaryDirectory(prefix='launch-profile-', dir=artifacts) as temporary:
        profile = Path(temporary)
        seed(profile / 'ziran', migrated)
        env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0', ZIRAN_ASSETS_BESIDE_EXECUTABLE='1')
        for key in ('DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS'):
            env.pop(key, None)
        env.update(HOME=str(profile), XDG_CONFIG_HOME=str(profile), XDG_DATA_HOME=str(profile),
                   XDG_CACHE_HOME=str(profile), XDG_RUNTIME_DIR=str(profile), XMODIFIERS='@im=none')
        display = subprocess.Popen(['Xvfb', '-displayfd', '1', '-screen', '0', '360x800x24',
                                    '-nolisten', 'tcp'], env=env, stdout=subprocess.PIPE, text=True)
        try:
            env['DISPLAY'] = ':' + str(int(display.stdout.readline()))
            label = 'migrated' if migrated else 'saved'
            with (artifacts / (label + '-capture.log')).open('wb') as capture_log:
                recorder = subprocess.Popen(
                    ['ffmpeg', '-y', '-v', 'error', '-f', 'x11grab', '-video_size', '360x800',
                     '-framerate', '30', '-i', env['DISPLAY'], '-t', '7', '-c:v', 'libx264',
                     '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', str(artifacts / (label + '.mp4'))],
                    env=env, stdout=capture_log, stderr=subprocess.STDOUT)
                try:
                    with (artifacts / (label + '.log')).open('wb') as log:
                        app = subprocess.Popen(['../../ziran/ziran/tools/refuse-user-data', 'unshare', '-Urn', 'stdbuf', '-oL', str(image)],
                                               cwd=root, env=env, stdout=log, stderr=subprocess.STDOUT)
                        try:
                            time.sleep(6)
                            assert app.poll() is None, 'Breeze launch fixture exited early'
                            text = (artifacts / (label + '.log')).read_text()
                            assert 'PASS first local state' in text, text
                            assert 'PASS first hosted geometry' in text, text
                            assert 'PASS saved Practice action is laid out' in text, text
                            window = subprocess.check_output(
                                ['xdotool', 'search', '--onlyvisible', '--name', 'Breeze isolated launch'],
                                env=env, text=True).splitlines()[0]
                            subprocess.run(['import', '-window', window,
                                            str(artifacts / (label + '-settled.png'))],
                                           env=env, check=True)
                        finally:
                            stop(app)
                    recorder.wait(timeout=5)
                    assert recorder.returncode == 0, 'Private-display recording failed'
                finally:
                    stop(recorder)
            print('PASS first and settled saved state: ' + label, flush=True)
        finally:
            stop(display)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--artifacts', type=Path, help='Optional recording directory; defaults to cleaned managed temporary files')
    parser.add_argument('--image', type=Path, help='Prebuilt current-tree launch-state fixture')
    args = parser.parse_args()
    temporary = tempfile.TemporaryDirectory(prefix='breeze-launch-') if args.artifacts is None else None
    args.artifacts = Path(temporary.name) if temporary else args.artifacts.resolve()
    args.artifacts.mkdir(parents=True, exist_ok=True)
    image = args.image.resolve() if args.image else root / 'build/launch-state'
    image.parent.mkdir(parents=True, exist_ok=True)
    if not args.image:
        subprocess.run(['../../ziran/ziran/ziran', 'build', 'tests/launch-state.test.tsx',
                        '--target', 'native', '-o', str(image)], cwd=root, check=True)
        subprocess.run(['python3', '../practice/figure/pack-models.py', 'assets/figure',
                        image.parent / 'assets/figure'], cwd=root, check=True)
    try:
        for migrated in (False, True):
            run(image, args.artifacts, migrated)
    finally:
        if temporary:
            temporary.cleanup()


if __name__ == '__main__':
    main()
