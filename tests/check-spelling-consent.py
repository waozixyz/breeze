"""Check account controls and that Profile never prompts for spelling consent.

Build tests/spelling-consent.test.tsx --target native -o build/spelling-consent, then
../../ziran/ziran/tools/private-app python3 tests/check-spelling-consent.py build/spelling-consent

Each stage runs the production shell with a synthetic account: on Diary's
spelling origin, on another node, and signed out. English and Arabic profiles.
"""
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
from pathlib import Path

assert os.environ.get('HARMONY_DESKTOP_RECOVERY') == '0'
assert os.environ['DISPLAY'] not in (':0', ':0.0')
assert {line.split(':')[0].strip() for line in
        Path('/proc/self/net/dev').read_text().splitlines()[2:]} == {'lo'}
base = Path(os.environ['XDG_DATA_HOME'])
assert base.parent == Path.home().parent
binary = Path(sys.argv[1]).resolve()


def start(mode, language):
    work = Path(tempfile.mkdtemp(prefix='spelling-', dir=base))
    store = work / 'ziran' / 'breeze'
    store.mkdir(parents=True)
    (store / 'spelling-case').write_text(mode)
    (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
    if language is not None:
        entity = work / 'ziran' / 'entity'
        entity.mkdir(parents=True)
        with sqlite3.connect(entity / 'data.db') as db:
            db.execute('CREATE TABLE IF NOT EXISTS app_state('
                       'instance TEXT NOT NULL,key TEXT NOT NULL,kind INTEGER NOT NULL,'
                       'value INTEGER NOT NULL,text TEXT,PRIMARY KEY(instance,key)'
                       ') WITHOUT ROWID')
            db.execute('INSERT OR REPLACE INTO app_state VALUES(?,?,?,?,?)',
                       ('main', 'language', 0, language, None))
    env = dict(os.environ, XDG_DATA_HOME=str(work),
               ZX_NAMESPACE_ROOT=str(work / 'files'), LC_ALL='C.UTF-8',
               ZIRAN_ASSETS_BESIDE_EXECUTABLE='1')
    (work / 'files').mkdir()
    log = (work / 'app.log').open('wb')
    process = subprocess.Popen(['stdbuf', '-oL', str(binary)], env=env,
                               stdout=log, stderr=subprocess.STDOUT)
    return work, work / 'ziran' / 'breeze' / 'spelling-observation', log, process


def stop(work, log, process):
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait(timeout=10)
    log.close()
    shutil.rmtree(work, ignore_errors=True)


def fail(work):
    print((work / 'app.log').read_text(errors='replace')[-2000:], flush=True)


def check_profile(mode, language=None):
    work, observation, log, process = start(mode, language)
    signed = mode != 'guest'

    def visible(key):
        return (state.get(key) or {}).get('width', 0) > 0

    try:
        end = time.monotonic() + 30
        state = {}
        while time.monotonic() < end:
            assert process.poll() is None, process.returncode
            try:
                state = json.loads(observation.read_text())
            except (OSError, ValueError):
                pass
            if (state.get('tab') == 'profile' and state.get('page') == 'account'
                    and visible('data') and visible('signOut' if signed else 'signIn')
                    and state.get('offered') == (mode == 'eligible')):
                break
            time.sleep(.08)
        else:
            raise AssertionError(('profile page', state))
        assert bool(state['owner']) == signed
        assert visible('nodes') and visible('exportKey') == signed, state
        assert visible('signIn') != signed and visible('importKey') != signed, state
        assert visible('signOut') == signed, state
        last = 'exportKey' if signed else 'restore'
        assert visible(last) and visible('about'), state
        assert state['about']['y'] >= state[last]['y'] + state[last]['height'], state
        for key in ['otherSignIn', 'settingsImport', 'spelling', 'dialog']:
            assert not visible(key), (key, state)
        assert not state['agreed'] and not state['consent'] and not state['busy']
        assert not state['waiting'] and not state['status']
        print('PASS profile', mode, language, flush=True)
    except BaseException:
        fail(work)
        raise
    finally:
        stop(work, log, process)


check_profile('eligible')
check_profile('eligible', 17)
check_profile('foreign')
check_profile('guest')
