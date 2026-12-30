"""Verify a guest meditation track through a private PipeWire monitor."""
from array import array
from contextlib import ExitStack
import hashlib
import json
import math
from pathlib import Path
import sqlite3
import subprocess
import sys
import time
import wave


def encoded(value):
    return json.dumps(value, separators=(',', ':'))


def seed(store):
    (store / 'breeze').mkdir(parents=True)
    (store / 'breeze/guide').write_text(encoded(dict(version=1, step=3, done=True)))
    practice = store / 'practice'
    practice.mkdir()
    scope = 'practice.scope:' + encoded(['', '', 'breeze.guest'])
    prefix = hashlib.sha256(encoded([scope, 'home']).encode()).hexdigest()
    (practice / f'account-{prefix}-home-cards-v1.json').write_text(
        encoded(['meditation', 'meditation', 'sunsalutation', 'taichi', 'workout-short']))
    with sqlite3.connect(practice / 'data.db') as db:
        db.execute('CREATE TABLE app_state(instance TEXT NOT NULL,key TEXT NOT NULL,'
                   'kind INTEGER NOT NULL,value INTEGER NOT NULL,text TEXT,'
                   'PRIMARY KEY(instance,key)) WITHOUT ROWID')
        for key, value in [('local_track_3', 'test'), ('practice_music_track_meditation', '3')]:
            db.execute('INSERT INTO app_state VALUES(?,?,?,?,?)',
                       ('main', encoded([scope, key]), 1, 0, 'v:' + value))
    library = store / 'libraries/practice-music'
    library.mkdir(parents=True)
    path = library / (hashlib.sha256(scope.encode()).hexdigest() + '-3')
    with wave.open(str(path), 'wb') as track:
        track.setparams((1, 2, 8000, 0, 'NONE', 'NONE'))
        track.writeframes(array('h', (round(12000 * math.sin(math.pi * i / 8))
                                      for i in range(8000))).tobytes())


def stop(process):
    process.terminate()
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def start(*command, **options):
    process = subprocess.Popen(command, **options)
    cleanup.callback(stop, process)
    return process


def run(*command):
    return subprocess.check_output(command, text=True, timeout=10).strip()


with ExitStack() as cleanup:
    home = Path.home()
    if not (home / 'audio-fixture').is_file():
        raise RuntimeError('Run through tests/hidden-audio.sh')
    seed(home / 'ziran')
    start('pipewire')
    for socket in ['pipewire-0', 'pulse/native']:
        for _ in range(100):
            if (home / socket).is_socket():
                break
            time.sleep(.05)
        else:
            raise RuntimeError(socket)
        if socket == 'pipewire-0':
            start('wireplumber', '-p', 'policy')
            start('pipewire-pulse')
    run('pactl', 'load-module', 'module-null-sink', 'sink_name=fixture')
    run('pactl', 'set-default-sink', 'fixture')
    app = start("env", "-u", "DBUS_SESSION_BUS_ADDRESS", sys.argv[1])
    window = run('xdotool', 'search', '--sync', '--onlyvisible', '--pid', str(app.pid)).splitlines()[0]
    run('xdotool', 'windowmove', window, '0', '0', 'windowsize', window, '900', '800')
    time.sleep(4)
    run('xdotool', 'mousemove', '--window', window, '240', '675', 'click', '1')
    time.sleep(4)
    recording = home / 'monitor.raw'
    output = cleanup.enter_context(recording.open('wb'))
    monitor = start('parec', '--device=fixture.monitor', '--raw', '--channels=1',
                    '--rate=8000', '--format=s16le', '--latency-msec=40', stdout=output)

    def verify(label, playing=True):
        # Ignore buffered samples, then inspect one second of fresh 100 ms blocks.
        time.sleep(.8)
        offset = recording.stat().st_size
        deadline = time.monotonic() + 4
        while recording.stat().st_size < offset + 16000:
            if app.poll() is not None or monitor.poll() is not None or time.monotonic() >= deadline:
                raise RuntimeError(f"No fresh audio samples during {label}")
            time.sleep(.05)
        with recording.open('rb') as stream:
            stream.seek(offset)
            samples = array('h', stream.read(16000))
        levels = []
        for i in range(0, 8000, 800):
            block = samples[i:i+800]
            # Magnitude at the 500 Hz fixture frequency, independent of phase.
            sine = sum(x * math.sin(math.pi * j / 8) for j, x in enumerate(block))
            cosine = sum(x * math.cos(math.pi * j / 8) for j, x in enumerate(block))
            levels.append(round(math.hypot(sine, cosine) / 400))
        print(label, min(levels), max(levels), flush=True)
        if (min(levels) <= 300 if playing else max(levels) >= 30):
            raise AssertionError((label, levels))

    def toggle():
        run('xdotool', 'mousemove', '--window', window, '450', '675', 'click', '1')

    verify('playing')
    run('xdotool', 'windowunmap', '--sync', window)
    verify('hidden')
    run('xdotool', 'windowmap', '--sync', window)
    verify('restored')
    toggle()
    verify('paused', False)
    run('xdotool', 'windowunmap', '--sync', window)
    verify('paused hidden', False)
    run('xdotool', 'windowmap', '--sync', window)
    verify('paused restored', False)
    toggle()
    verify('resumed')
