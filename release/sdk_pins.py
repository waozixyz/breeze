"""Read the module versions from the exact SDK tree used for the release."""
import json
import re
import subprocess


# The release runner checks out these repositories recursively. Website and
# coverage revisions are independent of the executable used to inspect Breeze.
TOOLCHAIN = ('spec/zx-spec', 'zx-runtime', 'zx-runner', 'src/compiler', 'src/ui', 'src/platform')


def check_toolchain(sdk):
    """Check the working sources behind the pinned SDK, without moving them."""
    git = ['git', '-C', sdk]
    # Compare against HEAD, not the index. A staged change can otherwise make
    # `git submodule status` show a clean compiler at the wrong revision.
    rows = subprocess.check_output([*git, 'ls-tree', 'HEAD', '--', *TOOLCHAIN], text=True)
    pins = {path: commit for mode, kind, commit, path in map(str.split, rows.splitlines())
            if mode == '160000' and kind == 'commit'}
    for path in TOOLCHAIN:
        if path not in pins or not (sdk / path / '.git').exists():
            raise ValueError(f'{path} missing from the pinned SDK toolchain')
        actual = subprocess.check_output(['git', '-C', sdk / path, 'rev-parse', 'HEAD'], text=True).strip()
        if actual != pins[path]:
            raise ValueError(f'{path} requires {pins[path]}, found {actual}')
    # A nested checkout can be absent without showing up in git diff.
    status = subprocess.check_output([*git, 'submodule', 'status', '--recursive', '--', *TOOLCHAIN], text=True)
    for row in status.splitlines():
        if not row.startswith(' '):
            raise ValueError(f'Unresolved SDK toolchain revision: {row}')
    changed = subprocess.check_output([*git, 'diff', '--name-only', '--ignore-submodules=untracked',
                                       'HEAD', '--', *TOOLCHAIN], text=True).splitlines()
    if changed:
        raise ValueError('Tracked changes in SDK toolchain: ' + ', '.join(changed))


def module_pins(sdk, revision):
    data = subprocess.check_output(['git', '-C', sdk, 'show', revision + ':modules/versions.json'])
    versions = json.loads(data)
    for name, commit in versions.items():
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*', name) or not re.fullmatch(r'[0-9a-f]{40}', commit):
            raise ValueError(f'Invalid SDK module pin for {name}')
    return {'ziran/' + name: commit for name, commit in versions.items()}


def required_modules(sdk, revision, packages):
    pins = module_pins(sdk, revision)
    # The SDK's HTML and X11 hosts compile these outside the app graph.
    modules = {'ip', 'avif'}
    for module in sorted(modules):
        if 'ziran/' + module not in pins:
            raise ValueError(f'SDK {revision} lacks the required host module {module}')
    for name, record in packages.items():
        if (not record.get('source') or record.get('local')
                or not re.fullmatch(r'[0-9a-f]{40}', record.get('commit', ''))):
            raise ValueError(f'{name} needs an exact source and commit in ziran.lock')
        if name.startswith('ziran/'):
            if pins.get(name) != record['commit']:
                raise ValueError(f'{name} does not match SDK {revision}. Run release/pin-sdk.py and ziran update')
            modules.add(name[6:])
    return sorted(modules)
