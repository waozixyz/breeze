"""Withdraw Diary's spelling consent from the Breeze profile, synthetically.

Build tests/spelling-consent.test.tsx --target native -o build/spelling-consent, then
../../ziran/tools/private-app python3 tests/check-spelling-consent.py build/spelling-consent

Each stage runs the production shell with a synthetic account: on Diary's
spelling origin, on another node, and signed out. English and Arabic labels.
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
title = '^Isolated Breeze spelling$'
english = 'Use AI to correct spelling?'
arabic = 'هل تريد استخدام الذكاء الاصطناعي لتصحيح الإملاء؟'
agreement = 'diary-spelling-v1@api.waozi.xyz'


def xdo(*args):
    return subprocess.run(['xdotool', *map(str, args)],
                          stdout=subprocess.PIPE, text=True).stdout.strip()


def app_window():
    found = xdo('search', '--onlyvisible', '--name', title)
    assert found, 'missing ' + title
    return found.splitlines()[-1]


def click(key, state):
    box = state[key]
    time.sleep(.2)
    win = app_window()
    xdo('windowfocus', '--sync', win, 'mousemove', '--window', win,
        round(box['x'] + box['width'] / 2), round(box['y'] + box['height'] / 2),
        'click', '1')
    time.sleep(.2)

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
               ZX_NAMESPACE_ROOT=str(work / 'files'), LC_ALL='C.UTF-8')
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


def withdraw_cycle(mode, language, expect):
    work, observation, log, process = start(mode, language)

    def wait(check, note):
        end = time.monotonic() + 30
        state = {}
        while time.monotonic() < end:
            assert process.poll() is None, process.returncode
            try:
                state = json.loads(observation.read_text())
            except (OSError, ValueError):
                pass
            if check(state):
                return state
            time.sleep(.08)
        fail(work)
        raise AssertionError((note, state))

    try:
        state = wait(lambda s: s.get('tab') == 'profile' and
                     s.get('page') == 'account' and s.get('owner', '') != '' and
                     s.get('key', {}).get('width', 0) > 0, 'profile spelling row')
        assert state['mode'] == mode
        assert state['offered'] is True
        assert state['agreed'] is False
        assert state['consent'] == ''
        assert state['title'] == expect, (state['title'], expect)
        click('key', state)
        state = wait(lambda s: s.get('agree', {}).get('width', 0) > 0,
                     'consent dialog')
        click('agree', state)
        state = wait(lambda s: s.get('agreed') is True and
                     s.get('consent') == agreement and s.get('busy') is False and
                     s.get('waiting') is False and not s.get('dialog'),
                     'stored agreement')
        assert not state.get('result')
        click('key', state)
        state = wait(lambda s: s.get('agreed') is False and
                     s.get('consent') == '' and s.get('busy') is False and
                     s.get('waiting') is False and not s.get('dialog'),
                     'withdrawn')
        assert not state.get('result')
        print('PASS spelling consent ' + mode +
              ('' if language is None else ' ar'), flush=True)
    except BaseException:
        fail(work)
        raise
    finally:
        stop(work, log, process)


def hidden(mode):
    work, observation, log, process = start(mode, None)
    signed = mode == 'foreign'
    try:
        end = time.monotonic() + 30
        state = {}
        while time.monotonic() < end:
            assert process.poll() is None, process.returncode
            try:
                state = json.loads(observation.read_text())
            except (OSError, ValueError):
                pass
            if state.get('tab') == 'profile' and state.get('page') == 'account' \
                    and (state.get('owner', '') != '') == signed:
                break
            time.sleep(.08)
        else:
            fail(work)
            raise AssertionError(('profile page', state))
        time.sleep(2)
        state = json.loads(observation.read_text())
        assert (state.get('owner', '') != '') == signed, state
        assert state.get('offered') is False, state
        assert state.get('key', {}).get('width', 0) == 0, state
        assert state.get('dialog', {}).get('width', 0) == 0, state
        print('PASS spelling consent ' + mode, flush=True)
    except BaseException:
        fail(work)
        raise
    finally:
        stop(work, log, process)


withdraw_cycle('eligible', None, english)
withdraw_cycle('eligible', 17, arabic)
hidden('foreign')
hidden('guest')
print('PASS spelling consent withdrawal', flush=True)
