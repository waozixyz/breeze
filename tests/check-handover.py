"""Run through check-handover.sh [PRACTICE...]."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

SCRATCH = Path(sys.argv[1])
CLI = Path(os.environ['ZIRAN_ROOT']) / 'build/ziran-compile'
CASES = ['meditation', 'patterns', 'whm', 'sunsalutation', 'workout', 'meditation:diary']


def start(source, name, env):
    log = SCRATCH / name
    with log.open('w') as output:
        process = subprocess.Popen(['stdbuf', '-oL', CLI, 'run', source], stdout=output,
                                   stderr=subprocess.STDOUT, env=env)
    process.log = log
    return process


def states(process):
    lines = process.log.read_text(errors='replace').splitlines()
    return [json.loads(line[6:]) for line in lines if line.startswith('state ') and line.endswith('}')]


def until(ready, what, *processes):
    end = time.monotonic() + 90
    while time.monotonic() < end:
        value = ready()
        if value:
            return value
        time.sleep(0.05)
    raise AssertionError((what, [(p.poll(), p.log.read_text(errors='replace')[-1500:]) for p in processes]))


def check(case):
    practice, _, tab = case.partition(':')
    home = SCRATCH / case.replace(':', '-')
    data = home / 'data/ziran/breeze'
    data.mkdir(parents=True)
    (data / 'isolated-close').write_text('1')
    env = dict(os.environ, BREEZE_TEST_PRACTICE=practice, HOME=str(home), ZX_NAMESPACE_ROOT=str(home),
               XDG_DATA_HOME=str(home / 'data'), XDG_CONFIG_HOME=str(home / 'config'))
    if tab:
        env['BREEZE_TEST_TAB'] = tab
    old = start('build/handover-1.zx', case + '-old', env)
    new = None
    try:
        until(lambda: states(old) and states(old)[-1]['session'], f'{case} starts', old)
        time.sleep(6)
        new = start('build/handover-2.zx', case + '-new', env)
        assert until(lambda: old.poll() is not None, f'{case}: the old window ends', old, new)
        assert old.returncode == 0, old.log.read_text()
        before = states(old)[-1]
        after = until(lambda: next((s for s in states(new) if s['session']), None),
                      f'{case}: the session goes on', new)
        for field in ('tab', 'mini', 'open'):
            assert before[field] == after[field], (case, field, before, after)
        assert after['build'] == 2 and after['session']['running'] is True, (case, after)
        assert before['session']['key'] == after['session']['key']
        was, now = before['session']['data'], after['session']['data']
        if was is not True:
            assert was['startedAt'] == now['startedAt'], (case, was, now)
        if practice == 'meditation':
            passed = now['state']['elapsedSeconds'] - was['state']['elapsedSeconds']
            assert was['state']['elapsedSeconds'] >= 4 and 0 <= passed <= 2, (case, was, now)
        first = len(states(new))
        until(lambda: len(states(new)) > first + 8, f'{case}: frames', new)
        later = states(new)[-1]['session']
        assert later['running'] and (now is True or later['data'] != now), (case, now, later)
        if os.environ.get('BREEZE_SHOTS'):
            shot = Path(os.environ['BREEZE_SHOTS']) / (case.replace(':', '-') + '.png')
            subprocess.run(['import', '-window', 'root', shot], check=True)
        print('PASS', case, flush=True)
    finally:
        for process in (old, new):
            if process and process.poll() is None:
                process.terminate()
                process.wait(20)


for case in sys.argv[2:] or CASES:
    check(case)
