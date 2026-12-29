#!/usr/bin/env python3
"""Measure the frames of the packaged ZX app on the X display it is started on.

    python3 benchmarks/taiji-frames.py PACKAGE [--output FILE.json] [--shots DIRECTORY]

PACKAGE is the folder of `ziran package`, the form in which Taiji installs Breeze. Run this
on a private display only, never on a desktop somebody uses: it moves the pointer. The app
gets an empty profile and a network without connections.

ZIRAN_FRAME_TIMING makes the renderer write the start and end of each frame it hands to the
display. `gap` is the time between the ends of successive frames while the screen keeps
moving, `late` the share of gaps longer than 1.5 refresh intervals. `answers` are the times
from a click to the end of the first frame after it, on pages that otherwise stand still.
"""
import argparse
import json
import os
from pathlib import Path
import shutil
import statistics
import subprocess
import tempfile
import time


def xdo(*words):
    return subprocess.run(['xdotool', *map(str, words)], check=True, timeout=20,
                          capture_output=True, text=True).stdout.strip()


def refresh():
    """The refresh interval of the display in ms, or 60 Hz if it names none."""
    for line in subprocess.run(['xrandr'], capture_output=True, text=True).stdout.splitlines():
        for word in line.split():
            if word.endswith(('*', '*+')):
                rate = float(word.rstrip('*+'))
                # A nested Xephyr screen has a rate of 0.
                return 1000 / (rate or 60)
    return 1000 / 60


def renderer(process):
    """What the running app draws with: the threads and devices tell, not the driver list."""
    folder = Path(f'/proc/{process}')
    threads = {path.read_text().strip() for path in folder.glob('task/*/comm')}
    devices = sorted({os.readlink(path) for path in folder.glob('fd/*')
                      if os.readlink(path).startswith(('/dev/nvidia', '/dev/dri/'))})
    software = any(name.startswith('llvmpipe') for name in threads)
    return dict(software=software, devices=devices)


def percentile(values, share):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(share * len(ordered)))]


class App:
    def __init__(self, package, profile):
        self.log = profile / 'frames.log'
        data = profile / 'data'
        store = data / 'ziran/breeze'
        if not store.is_dir():
            store.mkdir(parents=True)
            (store / 'guide').write_text('{"version":1,"step":3,"done":true}')
        env = dict(os.environ, HARMONY_DESKTOP_RECOVERY='0', ZIRAN_FRAME_TIMING='1',
                   ZIRAN_RUN_CONFIG=str(package / 'launch.json'), ZX_NAMESPACE_ROOT=str(data),
                   HOME=str(data), XDG_DATA_HOME=str(data), XDG_CONFIG_HOME=str(data),
                   XDG_STATE_HOME=str(data), XDG_CACHE_HOME=str(data / 'cache'),
                   XDG_RUNTIME_DIR=str(data), XMODIFIERS='@im=none')
        for name in ('DBUS_SESSION_BUS_ADDRESS', 'WAYLAND_DISPLAY', 'ZIRAN_RUN_IMAGE_FD'):
            env.pop(name, None)
        image = json.loads((package / 'launch.json').read_text())['image']
        self.started = time.monotonic_ns()
        with self.log.open('wb') as log:
            self.process = subprocess.Popen(
                ['unshare', '-rn', package / 'ziran-ui', package / image],
                env=env, stdout=log, stderr=log)
        while not self.frames():
            assert self.process.poll() is None, self.log.read_text()[-2000:]
            assert time.monotonic_ns() - self.started < 60e9, 'no frame within a minute'
            time.sleep(.005)
        self.window = xdo('search', '--sync', '--onlyvisible', '--name', '^Inner Breeze$').split()[0]

    def frames(self):
        rows = [line.split('\t') for line in self.log.read_text(errors='replace').splitlines()
                if line.startswith('ZX_FRAME\t')]
        return [(int(row[1]), int(row[2])) for row in rows if len(row) == 4]

    def cpu(self):
        fields = Path(f'/proc/{self.process.pid}/stat').read_text().rsplit(')', 1)[1].split()
        return (int(fields[11]) + int(fields[12])) / os.sysconf('SC_CLK_TCK')

    def close(self):
        self.process.terminate()
        try:
            self.process.wait(10)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()


def measure(app, interval, act):
    begin, cpu = time.monotonic_ns(), app.cpu()
    act()
    end = time.monotonic_ns()
    seconds = (end - begin) / 1e9
    frames = [frame for frame in app.frames() if begin <= frame[1] <= end]
    gaps = [(b[1] - a[1]) / 1e6 for a, b in zip(frames, frames[1:])]
    drawn = [(b - a) / 1e6 for a, b in frames]
    result = dict(seconds=round(seconds, 2), frames=len(frames),
                  cpu_percent=round(100 * (app.cpu() - cpu) / seconds, 1))
    if gaps:
        result.update(gap_median_ms=round(statistics.median(gaps), 2),
                      gap_p95_ms=round(percentile(gaps, .95), 2),
                      gap_p99_ms=round(percentile(gaps, .99), 2),
                      gap_max_ms=round(max(gaps), 2),
                      late_percent=round(100 * sum(gap > 1.5 * interval for gap in gaps) / len(gaps), 1),
                      draw_median_ms=round(statistics.median(drawn), 2),
                      draw_p95_ms=round(percentile(drawn, .95), 2))
    return result


class Last(Exception):
    """The scene named by --until is done."""


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('package', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--shots', type=Path)
    parser.add_argument('--size', default='1120x800')
    parser.add_argument('--until', metavar='SCENE', help='stop after this scene')
    parser.add_argument('--starts', type=int, default=4, help='how often to start the app')
    args = parser.parse_args()
    package = args.package.resolve()
    width, height = map(int, args.size.split('x'))
    interval = refresh()
    report = dict(refresh_ms=round(interval, 2), size=args.size,
                  cpus=len(os.sched_getaffinity(0)), load=os.getloadavg(), start_ms=[], scenes={})
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix='breeze-frames-'))
    try:
        for attempt in range(args.starts):
            app = App(package, folder)
            report['start_ms'].append(round((app.frames()[0][1] - app.started) / 1e6))
            if attempt < args.starts - 1:
                time.sleep(1)
                app.close()
        try:
            xdo('windowsize', '--sync', app.window, width, height)
            xdo('windowmove', app.window, 0, 0)
            time.sleep(2)

            def shot(name):
                if args.shots:
                    subprocess.run(['import', '-window', app.window, args.shots / (name + '.png')],
                                   check=True)
                if name == args.until:
                    raise Last

            def scene(name, act):
                report['scenes'][name] = measure(app, interval, act)
                shot(name)

            def click(x, y):
                xdo('mousemove', '--window', app.window, x, y, 'click', 1)

            def swipes():
                middle = width // 2
                for turn in range(6):
                    way = -1 if turn % 2 else 1
                    xdo('mousemove', '--window', app.window, middle + way * 150, 260, 'mousedown', 1)
                    for step in range(1, 16):
                        xdo('mousemove', '--window', app.window, middle + way * (150 - 20 * step), 260)
                        time.sleep(.012)
                    xdo('mouseup', 1)
                    time.sleep(.6)

            def answers(name, places, pause=.7):
                """Each place in turn: the time from the click to the next frame."""
                times = []
                for x, y in places:
                    xdo('mousemove', '--window', app.window, x, y)
                    time.sleep(.12)
                    begin = time.monotonic_ns()
                    xdo('click', 1)
                    time.sleep(pause)
                    # The press alone may draw a highlight, the page follows the release.
                    drawn = [frame[1] for frame in app.frames() if frame[1] > begin]
                    burst = [b - a for a, b in zip(drawn, drawn[1:])]
                    times.append(dict(first_ms=round((drawn[0] - begin) / 1e6, 1) if drawn else None,
                                      longest_gap_ms=round(max(burst, default=0) / 1e6, 1)))
                report['scenes'][name] = times
                shot(name)

            lumi, habits, practice, apps = ((width * (2 * i + 1) // 8, height - 40) for i in range(4))
            shot('home')
            xdo('mousemove', '--window', app.window, width // 2, 200)
            scene('banner', lambda: time.sleep(5))
            scene('swipes', swipes)
            # Lumi asks once whether it may go online; the lower left button says not now.
            click(*lumi)
            time.sleep(1)
            click(width // 2, height * 694 // 800)
            time.sleep(1)
            answers('tabs-first', [apps, habits, apps, lumi, apps])
            answers('tabs-again', [apps, habits, apps, lumi, apps, habits, apps, lumi, apps])
            answers('practice', [practice], 1.5)
            answers('categories', [(width * (2 * i + 1) // 8, 28) for i in (1, 2, 3, 0, 1, 2, 3, 0, 1)], 1)
            scene('yoga-banner', lambda: time.sleep(3))
            answers('yoga-start', [(width * 32 // 100, height * 84 // 100)], 2.5)
            # The introduction holds one pose; the skip button starts the moving rounds.
            scene('yoga-intro', lambda: time.sleep(2))
            answers('yoga-skip', [(width * 641 // 1120, height * 653 // 800)], .5)
            scene('yoga-rounds', lambda: time.sleep(8))
        except Last:
            pass
        else:
            assert app.process.poll() is None, app.log.read_text()[-2000:]
        finally:
            app.close()
        report['notes'] = [line for line in app.log.read_text(errors='replace').splitlines()
                           if not line.startswith('ZX_')][-20:]
    finally:
        shutil.rmtree(folder, ignore_errors=True)
    text = json.dumps(report, indent=2)
    print(text)
    if args.output:
        args.output.write_text(text + '\n')


if __name__ == '__main__':
    main()
