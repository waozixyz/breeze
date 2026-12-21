"""Fail the build preflight when another compiler is visible; never stop it."""
import datetime
import json
import re
import subprocess
import sys


BUILD_NAMES = {'make', 'gmake', 'ninja', 'ziran-compile', 'cargo', 'rustc',
               'collect2', 'lto1'}
BUILD_PATTERN = re.compile(r'(?:cc|c\+\+|cc1|cc1plus|gcc|g\+\+|clang(?:\+\+)?|'
                           r'ld(?:\.bfd|\.gold|\.lld)?)(?:-\d+)?')


def parse_processes(text):
    processes = []
    for line in text.splitlines():
        fields = line.split(None, 3)
        if (len(fields) != 4 or not fields[0].isdigit()
                or not fields[1].isdigit() or not fields[2]):
            raise ValueError('cannot read compiler process table')
        pid, parent, state, name = fields
        if not state.startswith('Z') and (name in BUILD_NAMES or BUILD_PATTERN.fullmatch(name)):
            processes.append({'pid': int(pid), 'parent_pid': int(parent),
                              'state': state, 'name': name})
    if not text.strip():
        raise ValueError('empty compiler process table')
    return sorted(processes, key=lambda process: process['pid'])


def receipt():
    # ps reads process metadata without requiring permission to dereference
    # /proc/PID/exe. Never turn inaccessible entries into a false quiet result.
    text = subprocess.check_output(
        ['ps', '-eo', 'pid=,ppid=,stat=,comm='], text=True)
    return {'stage': 'before_build',
            'observed_at_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'valid': True, 'build_processes': parse_processes(text)}


def main():
    try:
        observed = receipt()
    except (OSError, subprocess.CalledProcessError, ValueError) as error:
        print('BREEZE_PROCESS ' + json.dumps({'stage': 'before_build', 'valid': False,
                                             'error': str(error)}), flush=True)
        sys.exit('Cannot verify compiler process preflight')
    print('BREEZE_PROCESS ' + json.dumps(observed), flush=True)
    if observed['build_processes']:
        sys.exit('Other build processes are active; release their slot before benchmarking')


if __name__ == '__main__':
    main()
