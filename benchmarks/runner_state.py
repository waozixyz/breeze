"""Verify the runner entry points and stream its binary fingerprint."""
import json
import os
from pathlib import Path
import subprocess
import sys
from benchmark_inputs import file_sha256

PHASE_WRAPPERS = {'__wrap_' + name for name in (
    'bundle_layout_all', 'layout_input', 'platform_apply', 'platform_redraw')}


def runtime_stable(events):
    if len(events) != 2 or [e['stage'] for e in events] != ['before', 'after']:
        return False
    before, after = events
    if (before['image_sha256'] != after['image_sha256']
            or before['image_bytes'] != after['image_bytes'] or not before['image_bytes']):
        return False
    libraries = [{item['name']: (item['sha256'], item['bytes'])
                  for item in event['libraries']} for event in events]
    if any(not table or len(table) != len(event['libraries'])
           for table, event in zip(libraries, events)):
        return False
    # A lazy provider may load another library during the exercise. Keep its
    # final hash too, and require every initially loaded library to survive intact.
    return all(libraries[1].get(name) == value for name, value in libraries[0].items())


def receipt(path, stage):
    wanted = {'zx_ui_run', '__wrap_zx_ui_run', '__wrap_zx_frame_clock'}
    if os.environ.get('BREEZE_TRACE_INPUT') == '1':
        wanted.update(PHASE_WRAPPERS)
        wanted.update('__wrap_' + name for name in (
            'zx_ui_tree_refresh', 'zx_ui_bindings_frame',
            'zx_frames_call_with_types', 'zx_event_call'))
    symbols = set()
    with subprocess.Popen(['nm', '-D', '--defined-only', str(path)], stdout=subprocess.PIPE,
                          text=True) as process:
        for line in process.stdout:
            name = line.split()[-1] if line.split() else ''
            if name == 'zx_ui_run' or name.startswith('__wrap_zx_') or name in PHASE_WRAPPERS:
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
