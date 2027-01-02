"""Verify the checked-in release inputs against their pinned SDK revision."""
import json
from pathlib import Path
import re
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from sdk_pins import check_toolchain, required_modules

ROOT = Path(__file__).resolve().parents[1]
SDK = ROOT.parents[1] / 'ziran/ziran'
REVISION = re.search(r'^revision=([0-9a-f]{40})$', (ROOT / 'release/source.sh').read_text(), re.M)[1]
PACKAGES = json.loads((ROOT / 'ziran.lock').read_text())['packages']


class ReleaseToolchain(unittest.TestCase):
    def git(self, repo, *args):
        return subprocess.check_output(['git', '-C', repo, '-c', 'user.name=Fixture',
                                        '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
                                        *args], text=True).strip()

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.sdk = Path(temp.name)
        self.compiler = self.sdk / 'src/compiler'
        self.frontend = self.compiler / 'frontends/test'
        # Independent, local Git fixtures. No network or checkout of project sources.
        for repo in (self.frontend, self.compiler, self.sdk):
            repo.mkdir(parents=True, exist_ok=True)
            self.git(repo, 'init', '-q')
            (repo / 'source').write_text('original\n')
            self.git(repo, 'add', 'source')
            if repo != self.frontend:
                child = self.compiler if repo == self.sdk else self.frontend
                path = child.relative_to(repo).as_posix()
                (repo / '.gitmodules').write_text(f'[submodule "{path}"]\n path = {path}\n url = ../fixture\n')
                self.git(repo, 'config', f'submodule.{path}.url', '../fixture')
                self.git(repo, 'add', '.gitmodules')
                self.git(repo, 'update-index', '--add', '--cacheinfo', '160000',
                         self.git(child, 'rev-parse', 'HEAD'), path)
            self.git(repo, 'commit', '-qm', 'fixture')
        self.enterContext(patch('sdk_pins.TOOLCHAIN', ('src/compiler',)))

    def test_nested_edits_and_untracked_outputs(self):
        (self.frontend / 'untracked').write_text('generated')
        check_toolchain(self.sdk)
        (self.frontend / 'source').write_text('changed\n')
        with self.assertRaisesRegex(ValueError, 'Tracked changes.*src/compiler'):
            check_toolchain(self.sdk)

    def test_staged_compiler_still_compared_to_release_commit(self):
        original = self.git(self.compiler, 'rev-parse', 'HEAD')
        self.git(self.compiler, 'commit', '--allow-empty', '-qm', 'new compiler')
        current = self.git(self.compiler, 'rev-parse', 'HEAD')
        self.git(self.sdk, 'add', 'src/compiler')
        with self.assertRaisesRegex(ValueError, f'src/compiler requires {original}, found {current}'):
            check_toolchain(self.sdk)
        self.assertEqual(self.git(self.compiler, 'rev-parse', 'HEAD'), current)

    def test_missing_nested_frontend(self):
        self.frontend.rename(self.compiler / 'unavailable')
        with self.assertRaisesRegex(ValueError, 'frontends/test'):
            check_toolchain(self.sdk)


class ReleaseModules(unittest.TestCase):
    def test_locked_sources(self):
        modules = required_modules(SDK, REVISION, PACKAGES)
        self.assertEqual(set(modules), {'ip', 'avif'} | {n[6:] for n in PACKAGES if n.startswith('ziran/')})
        self.assertIn('sql', modules)
        self.assertIn('sqlite', modules)

    def test_missing_host_source_pin(self):
        with patch('sdk_pins.module_pins', return_value={'ziran/ip': '1' * 40}):
            with self.assertRaisesRegex(ValueError, 'host module avif'):
                required_modules(SDK, REVISION, {})

    def test_reject_unreproducible_sources(self):
        for name, change in [('ziran/sql', {'commit': '0' * 40}),
                             ('waozi/practice', {'local': True}),
                             ('ziran/react', {'source': ''})]:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, name):
                required_modules(SDK, REVISION, {name: {**PACKAGES[name], **change}})


if __name__ == '__main__':
    unittest.main()
