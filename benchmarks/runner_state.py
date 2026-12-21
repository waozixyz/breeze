"""Verify the runner entry points and stream its binary fingerprint."""
import json
from pathlib import Path
import subprocess
import sys
from benchmark_inputs import file_sha256


def receipt(path, stage):
    wanted = {'zx_ui_run', '__wrap_zx_ui_run', '__wrap_zx_frame_clock'}
    symbols = set()
    with subprocess.Popen(['nm', '-D', '--defined-only', str(path)], stdout=subprocess.PIPE,
                          text=True) as process:
        for line in process.stdout:
            name = line.split()[-1] if line.split() else ''
            if name == 'zx_ui_run' or name.startswith('__wrap_zx_'):
                symbols.add(name)
        if process.wait():
            raise RuntimeError('cannot verify native runner symbols')
    wrapped = stage not in {'ordinary_before', 'restored'}
    expected = wanted if wrapped else {'zx_ui_run'}
    if symbols != expected:
        raise RuntimeError('native runner does not have the expected entry points')
    return {'stage': stage, 'sha256': file_sha256(path), 'bytes': path.stat().st_size,
            'benchmark_wrapped': wrapped}


if __name__ == '__main__':
    print('BREEZE_RUNNER ' + json.dumps(receipt(Path(sys.argv[1]), sys.argv[2])))
