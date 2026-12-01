#!/usr/bin/env python3
"""Build the reviewed Apps controller with its locked dependency graph."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]


def read_lock(path):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError) as error:
        raise SystemExit(f'Cannot read the locked Apps graph at {path}: {error}') from None


def locked_packages(packages, app_id):
    by_id = {package['id']: package for package in packages}
    selected = {}
    pending = [app_id]
    while pending:
        identity = pending.pop()
        if identity not in selected:
            package = by_id[identity]
            selected[identity] = package
            pending.extend(package['dependencies'].values())
    return selected


def write_context(context, root_name, lock, app_id):
    packages = locked_packages(lock['packages'], app_id)
    app = packages[app_id]
    app_ref = app['commit']
    toolchain = lock['toolchain']
    root = {'name': root_name, 'dependencies': {'apps': app['id']},
            'dependency_refs': {'apps': app_ref}}
    isolated_lock = {'format': lock['format'], 'toolchain': toolchain, 'root': root,
                     'packages': [packages[key] for key in sorted(packages)]}
    (context / 'ziran.lock').write_text(json.dumps(isolated_lock, indent=2) + '\n')
    (context / 'ziran.toml').write_text(
        '[package]\nname = ' + json.dumps(root_name) +
        '\nmodule_roots = ["src"]\n\n[toolchain]\ngit = ' +
        json.dumps(toolchain['url']) + '\nref = ' +
        json.dumps(toolchain['commit']) + '\n\n[dependencies.apps]\ngit = ' +
        json.dumps(app['url']) + '\nref = ' + json.dumps(app_ref) + '\n')
    return app


def download_typescript_dependencies(compiler_root):
    environment = dict(os.environ, GOTOOLCHAIN='local', GO111MODULE='on')
    command = ['go', 'mod', 'download']
    for attempt in range(1, 4):
        result = subprocess.run(command, cwd=compiler_root / 'cmd/ts2zi',
                                env=environment, stderr=subprocess.PIPE, text=True)
        if result.returncode == 0:
            return
        sys.stderr.write(result.stderr)
        if attempt == 3 or 'TLS handshake timeout' not in result.stderr:
            result.check_returncode()
        print(f'Apps TypeScript dependencies: retrying Go module download ({attempt}/3)',
              file=sys.stderr, flush=True)
        time.sleep(5 * attempt)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ziran', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    # The host accepts the reviewed digest in every build. Compile the
    # controller from the locked package graph, including on development hosts.
    with tempfile.TemporaryDirectory(prefix='apps-lock-', dir=ROOT / 'build') as directory:
        context = Path(directory)
        (context / 'src').mkdir()
        lock = read_lock(ROOT / 'ziran.lock')
        try:
            root_name = lock['root']['name']
            app_id = lock['root']['dependencies']['apps']
            app = write_context(context, root_name, lock, app_id)
        except KeyError as error:
            raise SystemExit(f'Breeze lock is missing an Apps graph entry: {error}') from None
        package = Path(subprocess.check_output(
            [str(args.ziran.resolve()), 'pkg', 'path', 'apps', '--locked'],
            cwd=context, text=True).strip())
        controller_lock = read_lock(package / 'ziran.lock')
        try:
            provider = controller_lock['root']
            if provider['name'] != app['name']:
                raise SystemExit(f'Apps lock identifies {provider["name"]} instead of {app["name"]}')
            controller_app = app | {'dependencies': provider['dependencies'],
                                    'dependency_refs': provider['dependency_refs']}
            controller_lock['packages'].append(controller_app)
            write_context(context, root_name, controller_lock, app_id)
        except KeyError as error:
            raise SystemExit(f'Controller lock is missing an Apps graph entry: {error}') from None
        # Resolve the compiler from the locked source. Include the frontend
        # tools because the controller's Ziran entry imports TypeScript.
        lookup_environment = dict(os.environ, ZIRAN_PINNED_LAUNCHER='1')
        compiler_root = Path(subprocess.check_output(
            [str(args.ziran.resolve()), 'pkg', 'path', 'ziran', '--locked'],
            cwd=package, text=True, env=lookup_environment).strip())
        compiler = compiler_root / 'build/bin/ziran'
        tools = ('ziran', 'zi2zir', 'zi2zx', 'zi-api', 'ts2zi')
        if any(not (compiler_root / 'build/bin' / name).is_file() for name in tools):
            if not (compiler_root / 'build/bin/ts2zi').is_file():
                download_typescript_dependencies(compiler_root)
            subprocess.run(['make', '-j1', *('build/bin/' + name for name in tools)],
                           cwd=compiler_root, check=True)
        expected = re.search(r'AppsControllerSha256\s*::\s*"([a-f0-9]{64})"',
                             (ROOT / 'src/apps/apps_controller.zi').read_text()).group(1)
        output = args.output.resolve()
        output.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='controller-', dir=output) as staging:
            staged = Path(staging)
            subprocess.run(['python3', str(package / 'scripts/build-ui.py'),
                            '--output', str(staged), '--project', str(context),
                            '--compiler', str(compiler)], cwd=ROOT, check=True)
            actual = hashlib.sha256((staged / 'apps.zx').read_bytes()).hexdigest()
            if actual != expected:
                raise SystemExit('Apps controller does not match the reviewed host digest')
            for name in ('apps.sha256', 'manifest.json', 'apps.zx'):
                (staged / name).replace(output / name)


if __name__ == '__main__':
    main()
