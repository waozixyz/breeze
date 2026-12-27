"""One-device check-in probe, called under moto-habits.py's exclusive lock."""
import os
from pathlib import Path
import re
import runpy
import select
import subprocess
import tempfile
import time


HERE = Path(__file__).resolve().parent
ADB = ['adb', '-s', 'ZE2223BQZT', 'shell', '-T']
GUEST = ADB + ['run-as', 'xyz.waozi.inbx']
WATCH = './cache/habits-write-watch'


def install_observer():
    sdk = Path(os.getenv('ANDROID_SDK_ROOT') or os.getenv('ANDROID_HOME') or Path.home() / 'Android/Sdk')
    ndk = os.getenv('ANDROID_NDK_HOME') or os.getenv('ANDROID_NDK_ROOT')
    root = Path(ndk) if ndk else max(
        (p for p in (sdk / 'ndk').glob('[0-9]*') if re.fullmatch(r'[0-9.]+', p.name)),
        key=lambda p: list(map(int, p.name.split('.'))))
    cc = root / 'toolchains/llvm/prebuilt/linux-x86_64/bin/armv7a-linux-androideabi24-clang'
    with tempfile.TemporaryDirectory() as temp:
        binary = Path(temp) / 'watch'
        subprocess.run([cc, '-std=c99', '-Wall', '-Wextra', '-Werror', '-O2',
                        HERE / 'habits-write-watch.c', '-o', binary], check=True, timeout=30)
        with binary.open('rb') as stream:
            subprocess.run(GUEST + [f"sh -c 'mkdir -p cache && cat >{WATCH} && chmod 700 {WATCH}'"],
                           stdin=stream, check=True, timeout=15)


def _timing(event, stamps):
    low, high = event['event_monotonic_bounds_ns']
    lower, created, renamed, confirmed = stamps
    if not 0 < low <= high <= created <= renamed <= confirmed:
        raise RuntimeError('Write does not follow this check-in')
    return dict(durable_lower_ms=(lower - high) // 10000 / 100 if lower else None,
                event_id=event['event_id'],
                create_seen_ms=round((created - low) / 1e6, 2),
                rename_seen_ms=round((renamed - low) / 1e6, 2),
                durable_upper_ms=(confirmed - low + 9999) // 10000 / 100)


def _saved_event(previous, read_events):
    # Small writes can finish before the runner flushes its input trace.
    # Poll logcat only. Keep the original observer timestamps and tap once.
    deadline = time.monotonic() + 3
    while True:
        events = [e for e in read_events() if e['event_id'] > previous]
        if len(events) > 1:
            raise RuntimeError('Multiple new inputs during one check-in')
        if events and events[0]['outcome'] == 'presented':
            return events[0]
        if time.monotonic() >= deadline:
            raise RuntimeError('No presented check-in after input ' + str(previous))
        time.sleep(.05)


def observe_write(path, x, y, pid, input_trace, foreground):
    """Tap once. Bound the save from finger lift through directory sync."""
    if not re.fullmatch(r'files/ziran/habits/[a-zA-Z0-9_.-]*habits-v1\.json', path):
        raise ValueError('Expected the disposable guest history')
    collect = runpy.run_path(str(HERE / '../../../ziran/ziran/tests/benchmarks/platform-runners/input_latency.py'))['collect']
    previous = max((int(line.split('\t')[3]) for line in input_trace(pid)
                    if line.startswith('ZX_INPUT\t1\tinput\t')), default=0)
    with subprocess.Popen(GUEST + [WATCH, *path.rsplit('/', 1)], stdout=subprocess.PIPE) as proc:
        try:
            if not select.select([proc.stdout], [], [], 5)[0] or proc.stdout.readline().strip() != b'READY':
                raise RuntimeError('Could not arm the history observer')
            foreground()
            subprocess.run(ADB + ['input', 'tap', str(int(x)), str(int(y))], check=True, timeout=10)
            output, _ = proc.communicate(timeout=22)
            if proc.returncode:
                raise RuntimeError('History observer did not confirm the write')
        finally:
            if proc.poll() is None:
                proc.kill()
    event = _saved_event(previous, lambda: collect(input_trace(pid))['events'])
    return _timing(event, map(int, output.split()))
