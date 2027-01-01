"""Verify the checked-in release inputs against their pinned SDK revision."""
import json
from pathlib import Path
import re
import unittest

from sdk_pins import required_modules

ROOT = Path(__file__).resolve().parents[1]
SDK = ROOT.parents[1] / 'ziran/ziran'
REVISION = re.search(r'^revision=([0-9a-f]{40})$', (ROOT / 'release/source.sh').read_text(), re.M)[1]
PACKAGES = json.loads((ROOT / 'ziran.lock').read_text())['packages']


class ReleaseModules(unittest.TestCase):
    def test_locked_sources(self):
        modules = required_modules(SDK, REVISION, PACKAGES)
        self.assertEqual(set(modules), {'ip'} | {n[6:] for n in PACKAGES if n.startswith('ziran/')})
        self.assertIn('sql', modules)
        self.assertIn('sqlite', modules)

    def test_reject_unreproducible_sources(self):
        for name, change in [('ziran/sql', {'commit': '0' * 40}),
                             ('waozi/practice', {'local': True}),
                             ('ziran/react', {'source': ''})]:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, name):
                required_modules(SDK, REVISION, {name: {**PACKAGES[name], **change}})


if __name__ == '__main__':
    unittest.main()
