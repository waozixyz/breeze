"""Compact workload provenance; retain per-file hashes in memory for drift only."""
import hashlib
import json
import os
from pathlib import Path
import re
import tomllib

SKIP = {'.git', 'build', 'dist', 'output', 'node_modules', '__pycache__',
        'tests', 'test', 'testdata', 'testsuite', 'testsuites', 'docs', 'doc', 'examples', 'benchmarks', 'site',
        'release', 'archive', 'backup', 'profiles', 'ignored'}
SUFFIXES = {'.c', '.h', '.cc', '.cpp', '.tsx', '.ts', '.css', '.inc', '.def',
            '.S', '.s', '.glsl', '.vert', '.frag', '.json', '.toml', '.lock',
            '.list', '.txt', '.sh', '.py', '.mjs'}
NAMES = {'Makefile', 'CMakeLists.txt', 'meson.build', 'native-env', 'ziran'}
HARNESS = ('practice-close.test.tsx', 'tests/practice-close.c',
           'benchmarks/diary-practice.c', 'benchmarks/diary-practice.py',
           'benchmarks/diary-practice.sh', 'benchmarks/benchmark_inputs.py',
           'benchmarks/runner_state.py')


def relevant(path):
    return (path.suffix in SUFFIXES or path.name in NAMES) and not (
        '.test.' in path.name or path.stem.endswith('_test')
        or path.name.startswith(('test_', 'README', 'CHANGELOG', 'LICENSE')))


def files(path):
    if path.is_file():
        yield path
        return
    if not path.is_dir():
        raise FileNotFoundError(path.name)
    seen = set()
    # Walk actual bodies, not Git gitlink entries. Follow local source links
    # but stop cycles and omit unrelated docs/tests/build trees.
    for directory, dirs, names in os.walk(path, followlinks=True):
        real = Path(directory).resolve()
        if real in seen:
            dirs[:] = []
            continue
        seen.add(real)
        dirs[:] = sorted(d for d in dirs if d not in SKIP and not d.startswith('.'))
        for name in sorted(names):
            item = Path(directory) / name
            if item.is_file() and relevant(item):
                yield item


def workload_scopes(root):
    sources = resolved_sources(root)
    sdk = sources['ziran/ui'].parents[1]
    scopes = {'app': [root / 'app.tsx', root / 'src'],
              'app-config': [root / name for name in
                             ('ziran.toml', 'ziran.lock', 'tsconfig.json')],
              'harness': [root / name for name in HARNESS],
              'sdk': [sdk / 'src', sdk / 'Makefile', sdk / 'tools/native-env']}
    if (root / 'ziran.local.toml').exists():
        scopes['app-config'].append(root / 'ziran.local.toml')
    # Include local provider C bodies declared by Breeze's service paths.
    scopes['app'].extend(sorted((root / 'android').glob('*.c')))
    pending = [(name, path, 'app') for name, path in sorted(sources.items())]
    seen = set()
    while pending:
        name, path, owner = pending.pop(0)
        if path in seen:
            continue
        seen.add(path)
        scope = 'module/' + name
        if scope in scopes and scopes[scope] != [path]:
            scope += '@' + owner.replace('/', '-')
        scopes[scope] = [path]
        pending.extend((child, location, name) for child, location
                       in sorted(resolved_sources(path).items()))
    # Native SDK sources also depend on support modules outside app imports.
    for name in sorted(set(re.findall(r'modules/([\w-]+)', (sdk / 'Makefile').read_text()))):
        path = sdk / 'modules' / name
        if path.is_dir():
            scopes.setdefault('module/ziran/' + name, [path])
    return sdk, scopes


def resolved_sources(root):
    lock = root / 'ziran.lock'
    sources = json.loads(lock.read_text()).get('sources', {}) if lock.exists() else {}
    local = root / 'ziran.local.toml'
    if local.exists():
        sources.update(tomllib.loads(local.read_text()).get('links', {}))
    return {name: (root / path).resolve() for name, path in sources.items()}


def file_sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(65536), b''):
            digest.update(block)
    return digest.hexdigest()


def snapshot(root):
    _, scopes = workload_scopes(root)
    result = {}
    for scope, paths in sorted(scopes.items()):
        for base in paths:
            for item in files(base):
                # Logical names contain no machine paths or device identifiers.
                relative = item.relative_to(base) if base.is_dir() else Path(base.name)
                prefix = base.name + '/' if len(paths) > 1 and base.is_dir() else ''
                if scope == 'harness':
                    relative = item.relative_to(root)
                key = scope + '/' + prefix + relative.as_posix()
                result[key] = file_sha256(item)
    return result


def compact(hashes):
    groups = {}
    for path, digest in sorted(hashes.items()):
        # Module names have two components; all other scopes have one.
        count = 3 if path.startswith('module/') else 1
        scope = '/'.join(path.split('/')[:count])
        groups.setdefault(scope, {})[path] = digest
    summary = {}
    for scope, entries in sorted(groups.items()):
        payload = json.dumps(entries, sort_keys=True, separators=(',', ':')).encode()
        summary[scope] = {'files': len(entries), 'sha256': hashlib.sha256(payload).hexdigest()}
    payload = json.dumps(summary, sort_keys=True, separators=(',', ':')).encode()
    return {'sha256': hashlib.sha256(payload).hexdigest(), 'scopes': summary}


def drift(before, after):
    return [{'path': path, 'before': before.get(path), 'after': after.get(path)}
            for path in sorted(before.keys() | after.keys()) if before.get(path) != after.get(path)]
