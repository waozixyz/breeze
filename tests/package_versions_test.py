"""Reject module releases that disagree with their public version or package role."""
import copy
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
spec = importlib.util.spec_from_file_location("package_versions", ROOT / "scripts/check-package-versions.py")
versions = importlib.util.module_from_spec(spec)
spec.loader.exec_module(versions)


class PackageVersionsTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="inbe-package-versions-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.ledger = json.loads((ROOT / "apps/versions.json").read_text())
        for source in [*versions.NAMES.values(), *self.ledger.get("node_apps", {})]:
            if source is None:
                continue
            directory = self.root / "apps" / source
            directory.mkdir(parents=True)
            (directory / "CHANGELOG.md").write_text((ROOT / "apps" / source / "CHANGELOG.md").read_text())
        self.write(self.ledger)

    def write(self, ledger):
        (self.root / "apps/versions.json").write_text(json.dumps(ledger))

    def test_current_release(self):
        self.assertEqual(versions.validate(self.root), self.ledger)

    def test_each_module_needs_its_own_changelog_version(self):
        for name, source in versions.NAMES.items():
            if source is None:
                continue
            with self.subTest(app=name):
                value = copy.deepcopy(self.ledger)
                value["apps"][name]["version"] = "9.8.7"
                self.write(value)
                with self.assertRaisesRegex(ValueError, "changelog and ledger differ"):
                    versions.validate(self.root)

    def test_habits_ledger_matches_the_pinned_release(self):
        habits = self.ledger["apps"]["habits"]
        package = self.root / "build/packages/habits"
        package.mkdir(parents=True)
        manifest = package / "release.json"
        with self.assertRaisesRegex(ValueError, "Pinned Habits release metadata is missing"):
            versions.validate(self.root, check_pinned_habits=True)
        (package / "CHANGELOG.md").write_text(f"# Changelog\n\n## [{habits['version']}] - 2026-11-30\n")
        manifest.write_text(json.dumps({"version": habits["version"], "sequence": habits["sequence"]}))
        self.assertEqual(versions.validate(self.root, check_pinned_habits=True), self.ledger)
        manifest.write_text(json.dumps({"version": habits["version"], "sequence": habits["sequence"] + 1}))
        with self.assertRaisesRegex(ValueError, "Habits ledger differs from the pinned package"):
            versions.validate(self.root, check_pinned_habits=True)

    def test_invalid_sequences_versions_and_package_roles(self):
        for field, candidates in {
            "version": ("Unreleased", "01.0.0", "1.0", 1),
            "sequence": (0, -1, True, 1.5, 2147483648),
            "id": ("diary", "inbe.lists"),
            "bundled": (False, 0, "false"),
        }.items():
            for candidate in candidates:
                with self.subTest(field=field, value=candidate):
                    value = copy.deepcopy(self.ledger)
                    value["apps"]["diary"][field] = candidate
                    self.write(value)
                    with self.assertRaises(ValueError):
                        versions.validate(self.root)

    def test_packages_declare_a_supported_host_interface(self):
        # Just outside the ledger's range, so the check follows interface bumps.
        below = self.ledger["oldest_host_api"] - 1
        above = self.ledger["host_api"] + 1
        for candidate in (below, above, "5", True, None):
            with self.subTest(host_api=candidate):
                value = copy.deepcopy(self.ledger)
                value["apps"]["diary"]["host_api"] = candidate
                self.write(value)
                with self.assertRaisesRegex(ValueError, "host_api must be between"):
                    versions.validate(self.root)
        # Without one, a package needs the ledger's host, and so does the
        # root package that carries it.
        value = copy.deepcopy(self.ledger)
        del value["apps"]["diary"]["host_api"]
        del value["apps"]["inbe"]["host_api"]
        self.write(value)
        self.assertEqual(versions.validate(self.root), value)

    def test_root_package_needs_the_newest_bundled_host(self):
        value = copy.deepcopy(self.ledger)
        # Keep existing packages in range; only Lumi needs a newer root.
        current = value["host_api"]
        value["host_api"] = current + 1
        value["apps"]["inbe"]["host_api"] = current
        value["apps"]["lumi"]["host_api"] = current + 1
        self.write(value)
        with self.assertRaisesRegex(ValueError, "the root package carries it"):
            versions.validate(self.root)

    def test_host_interface_range(self):
        newer = self.ledger["host_api"] + 1
        for field, candidate in (("oldest_host_api", newer), ("oldest_host_api", 0),
                                 ("oldest_host_api", None), ("host_api", 65536)):
            with self.subTest(field=field, value=candidate):
                value = copy.deepcopy(self.ledger)
                value[field] = candidate
                self.write(value)
                with self.assertRaises(ValueError):
                    versions.validate(self.root)

    def test_every_app_is_available_offline(self):
        value = copy.deepcopy(self.ledger)
        value["apps"]["habits"]["bundled"] = False
        self.write(value)
        with self.assertRaisesRegex(ValueError, "every app must be bundled"):
            versions.validate(self.root)

    def test_changelog_requires_a_numeric_first_release(self):
        changelog = self.root / "apps/diary/CHANGELOG.md"
        changelog.write_text("# Diary\n## [Unreleased] - 2026-10-06\n")
        with self.assertRaisesRegex(ValueError, "numeric release"):
            versions.validate(self.root)

    def test_package_resources_do_not_trigger_an_apk_release(self):
        # Apply the ordered positive and negative path globs used by Actions.
        import fnmatch

        def triggered(workflow, path):
            text = (ROOT / ".github/workflows" / workflow).read_text()
            block = text.split("    paths:\n", 1)[1].split("  workflow_dispatch:", 1)[0]
            included = False
            for pattern in re.findall(r"^      - '([^']+)'$", block, re.M):
                excluded = pattern.startswith("!")
                if fnmatch.fnmatchcase(path, pattern.lstrip("!")):
                    included = not excluded
            return included

        for path in ("apps/diary/src/native/diary_view.zi", "assets/practices/breath.png",
                     "locales/en.txt", "themes/catalog_dark.css",
                     "scripts/prepare-package-assets.py", "src/apps/versions.zi"):
            with self.subTest(path=path):
                self.assertTrue(triggered("packages.yml", path))
                self.assertFalse(triggered("release.yml", path))
        for path in ("src/apps/module_host.zi", "droid/app/build.gradle",
                     "CHANGELOG.md", "apps/publishers.json"):
            with self.subTest(path=path):
                self.assertTrue(triggered("release.yml", path))


if __name__ == "__main__":
    unittest.main()
