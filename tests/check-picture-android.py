"""Run after `sh tests/build-backup-android.sh picture` from the Breeze root."""
import json
from pathlib import Path
import subprocess
import time

SERIAL = 'ZE2223BQZT'
PACKAGE = 'xyz.waozi.inbe.picturetest'
APK = 'build/picture-check.apk'
BASE = 'files/ziran/breeze/'


def adb(*args, data=None, check=True):
    return subprocess.run(['adb', '-s', SERIAL, *args], input=data, text=True,
                          stdout=subprocess.PIPE, timeout=100, check=check).stdout.strip()


def shell(command, **kwargs):
    return adb('shell', command, **kwargs)


def wait(description, predicate):
    end = time.monotonic() + 30
    state = {}
    while time.monotonic() < end:
        record = shell(f'run-as {PACKAGE} cat {BASE}picture-state 2>/dev/null', check=False)
        if record:
            state = json.loads(record)
            if state['running'] and predicate(state):
                print(description, state['elapsed'], 'seconds', flush=True)
                return state
        time.sleep(.3)
    raise TimeoutError((description, state, shell('pidof ' + PACKAGE, check=False)))


def foreground():
    if ' ' + PACKAGE + '/' not in shell('dumpsys activity activities | grep mResumedActivity'):
        raise RuntimeError('Test app is not in the foreground')


def launch():
    shell(f'am start -W -n {PACKAGE}/com.ziran.app.ZxActivity')


def open_meditation():
    launch()
    foreground()
    time.sleep(2)
    shell(f'am start -W -n {PACKAGE}/com.ziran.app.ZxActivity '
          '-a xyz.waozi.inbe.action.START_PRACTICE --es com.ziran.modules.OPEN breeze-launch --ei practice_id 1')


def test():
    shell('input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard')
    time.sleep(1)
    if 'showing=true' in shell('dumpsys window policy'):
        raise RuntimeError('Moto is locked')
    shell(f'run-as {PACKAGE} mkdir -p {BASE}')
    for key, text in [('guide', '{"version":1,"step":3,"done":true}'), ('picture-test', 'guest')]:
        shell(f"run-as {PACKAGE} sh -c 'cat > {BASE}{key}'", data=text)
    open_meditation()
    initial = wait('Meditation', lambda s: s['controls'] and s['elapsed'] >= 3)
    pid = shell('pidof ' + PACKAGE)
    foreground()
    shell('input keyevent KEYCODE_HOME')
    small = wait('System PiP', lambda s: s['picture'] and s['elapsed'] > initial['elapsed'])
    launch()
    full = wait('Restored', lambda s: not s['picture'] and s['controls'] and s['elapsed'] > small['elapsed'])
    assert shell('pidof ' + PACKAGE) == pid
    foreground()
    shell('input keyevent KEYCODE_HOME')
    last = wait('Second PiP', lambda s: s['picture'] and s['elapsed'] >= full['elapsed'] + 3)
    shell('am force-stop ' + PACKAGE)
    shell(f'run-as {PACKAGE} rm -f {BASE}picture-state')
    open_meditation()
    saved = wait('Recovered paused', lambda s: s['controls'] and s['paused'] and s.get('pause'))
    assert saved['elapsed'] >= last['elapsed'] - 1
    box = saved['pause']
    x = round((box['x'] + box['width'] / 2) * 1.75)
    y = round((box['y'] + box['height'] / 2) * 1.75 + 45)
    assert 0 < x < 720 and 45 < y < 1350
    foreground()
    shell(f'input tap {x} {y}')
    wait('Resumed', lambda s: not s['paused'] and s['elapsed'] > saved['elapsed'])


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run with assertions enabled')
    permissions = subprocess.check_output(['aapt', 'dump', 'permissions', APK], text=True)
    assert 'android.permission.INTERNET' not in permissions and f'package: {PACKAGE}\n' in permissions
    with (Path.home()/'.cache/harmony/moto.lock').open('a') as lock:
        subprocess.run(['flock', '-w', '600', str(lock.fileno())], pass_fds=(lock.fileno(),), check=True)
        assert shell('getprop ro.serialno') == SERIAL and not shell('pm path ' + PACKAGE, check=False)
        if 'Success' not in adb('install', '-t', APK):
            raise RuntimeError('Test APK installation failed')
        try:
            test()
        finally:
            if 'Success' not in adb('uninstall', PACKAGE):
                raise RuntimeError('Test package removal failed')
    print('PASS Moto PiP, process restart, resume and cleanup')
