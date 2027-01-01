"""Read the module versions from the exact SDK tree used for the release."""
import json
import re
import subprocess


def module_pins(sdk, revision):
    data = subprocess.check_output(['git', '-C', sdk, 'show', revision + ':modules/versions.json'])
    versions = json.loads(data)
    for name, commit in versions.items():
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*', name) or not re.fullmatch(r'[0-9a-f]{40}', commit):
            raise ValueError(f'Invalid SDK module pin for {name}')
    return {'ziran/' + name: commit for name, commit in versions.items()}


def required_modules(sdk, revision, packages):
    pins = module_pins(sdk, revision)
    # The SDK HTML host includes modules/ip/ip.h outside the app graph.
    modules = {'ip'}
    for name, record in packages.items():
        if (not record.get('source') or record.get('local')
                or not re.fullmatch(r'[0-9a-f]{40}', record.get('commit', ''))):
            raise ValueError(f'{name} needs an exact source and commit in ziran.lock')
        if name.startswith('ziran/'):
            if pins.get(name) != record['commit']:
                raise ValueError(f'{name} does not match SDK {revision}. Run release/pin-sdk.py and ziran update')
            modules.add(name[6:])
    return sorted(modules)
