#!/usr/bin/env python3
"""Run the checks that match what a push changes.

Git runs this from .githooks/pre-push with the pushed refs on stdin.
`make pre-push-check` runs it for everything not yet on origin/master.
Local checks read temporary archives of the pushed commits. App bundle
and browser cadence checks run on physical Alpha with live build output.
"""

import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parent.parent


def git(*arguments):
    return subprocess.run(["git", *arguments], cwd=ROOT, capture_output=True,
                          text=True, errors="surrogateescape", check=True).stdout


def pushed_ranges(lines):
    """(base, commit) for each pushed ref with an application source tree."""
    ranges = []
    for line in lines:
        parts = line.split()
        if len(parts) != 4:
            continue
        _, local, _, remote = parts
        if not local.strip("0"):
            continue
        # Tags of commits get the same checks as branches. Raw tree and blob
        # tags do not identify a commit to submit to the app gate.
        target = local + "^{}"
        if git("cat-file", "-t", target).strip() != "commit":
            continue
        tip = git("rev-parse", target).strip()
        if not remote.strip("0"):
            remote = new_ref_base(tip)
        ranges.append((remote, tip))
    return ranges


def new_ref_base(tip):
    origin = subprocess.run(["git", "rev-parse", "--verify", "--quiet", "origin/master^{commit}"],
                            cwd=ROOT, capture_output=True, text=True)
    if origin.returncode == 0:
        base = subprocess.run(["git", "merge-base", tip, origin.stdout.strip()],
                              cwd=ROOT, capture_output=True, text=True)
        if base.returncode == 0:
            return base.stdout.strip()
        if base.returncode != 1:
            base.check_returncode()
    elif origin.returncode != 1:
        origin.check_returncode()
    return git("hash-object", "-t", "tree", os.devnull).strip()


def changed_files(ranges):
    files = set()
    for base, tip in ranges:
        names = git("diff", "--name-only", "-z", base, tip, "--")
        files.update(path for path in names.split("\0") if path)
    return sorted(files)


def plan(files, source):
    """The checks for these changed files, in the order they run."""
    def any_of(*prefixes):
        return any(path.startswith(prefixes) for path in files)

    def any_suffix(*suffixes):
        return any(path.endswith(suffixes) for path in files)

    # These metadata checks need no compiler or fetched package graph.
    checks = [("version files agree", ["python3", "scripts/check-version.py"]),
              ("package versions", ["python3", "scripts/check-package-versions.py"]),
              ("package version tests", ["python3", "tests/package_versions_test.py"])]
    codec_inputs = {"scripts/generate-module-codecs.py", "src/apps/value_codec.zi",
                    "apps/diary/src/native/diary_types.zi", "ziran.lock"}
    if codec_inputs.intersection(files) or any(
        Path(path).parent == Path("src/apps") and path.endswith("_types.zi") for path in files
    ):
        checks.append(("module codec freshness", ["make", "-s", "PACKAGE_FLAGS=--locked", "module-codec-check"]))
    if any_of("locales/", "assets/fonts/") or any_suffix(".zi", ".ts", ".tsx"):
        checks.append(("translations and fonts", ["make", "-s", "PACKAGE_FLAGS=--locked", "locale-check"]))
    if any_suffix(".zi", ".ts", ".tsx"):
        checks.append(("canonical UI APIs", ["make", "-s", "PACKAGE_FLAGS=--locked",
                                            "clean-text-api-check", "button-api-check"]))
    if any_of("apps/", "src/apps/", "locales/"):
        checks.append(("app bundles", ["python3", "scripts/release-ready-alpha.py", "apps-test"]))
    if any_of("apps/practice/", "assets/", "src/", "web-assets/", "Makefile", "mk/", "ziran.lock", "ziran.toml",
              "scripts/web", "scripts/pre-push-checks.py", "scripts/release-ready", "scripts/telegram_host.js",
              "scripts/prepare-practice-content.py", "scripts/stage-practice-figure.py",
              ".github/workflows/ci.yml", ".github/workflows/release.yml", ".github/local-ci/",
              ".github/emscripten-version"):
        checks.append(("Alpha web cadence", ["python3", "scripts/release-ready-alpha.py", "-j1",
                                            "PACKAGE_FLAGS=--locked", "ZIRAN_JOBS=1",
                                            "build/dist/web/index.html", "web-smoke-test",
                                            "web-smoke-test-firefox"]))
    if any_of(".github/workflows/", "scripts/package-release.py", "scripts/release",
              "scripts/check-version.py", "tests/release_test.py", "tests/package_workflow_test.py"):
        checks.append(("release workflow", ["python3", "tests/release_test.py"]))
        checks.append(("package workflow", ["python3", "tests/package_workflow_test.py"]))
    python = [path for path in files if path.endswith(".py") and (source / path).is_file()]
    if python:
        checks.append(("Python syntax", ["python3", "-m", "py_compile", *python]))
    if any_of("src/web_boot.js", "tests/web_storage_test.mjs"):
        checks.append(("web storage", ["node", "tests/web_storage_test.mjs"]))
    scripts = [path for path in files if path.endswith((".js", ".mjs")) and (source / path).is_file()]
    for path in scripts:
        checks.append((path + " syntax", ["node", "--check", path]))
    return checks


def archive(tip, source):
    # Archive the tree to keep stored source bytes without export-subst expansion.
    with subprocess.Popen(["git", "archive", "--format=tar", tip + "^{tree}"],
                          cwd=ROOT, stdout=subprocess.PIPE) as producer:
        subprocess.run(["tar", "-xf", "-", "-C", str(source)], stdin=producer.stdout, check=True)
        producer.stdout.close()
        if producer.wait() != 0:
            raise RuntimeError(f"Could not archive pushed commit {tip}")


def run_check(name, command, source, environment, tip, failed, *, stream=False):
    label = name + " at " + tip[:12]
    started = time.monotonic()
    if stream:
        print(f"pre-push: running {label}", flush=True)
    result = subprocess.run(command, cwd=source, env=environment, text=True,
                            stdout=None if stream else subprocess.PIPE,
                            stderr=None if stream else subprocess.STDOUT)
    seconds = time.monotonic() - started
    if result.returncode == 0:
        print(f"pre-push: {label} passed ({seconds:.0f} s)")
    else:
        if result.stdout:
            print("\n".join(result.stdout.strip().splitlines()[-25:]))
        print(f"pre-push: {label} FAILED: {' '.join(command)}")
        failed.append(label)


def run(files, ranges):
    failed = []
    environment = dict(os.environ)
    # Keep the local checks and their fixtures independent of the original index.
    git_dir = git("rev-parse", "--absolute-git-dir").strip()
    for name in git("rev-parse", "--local-env-vars").splitlines():
        environment.pop(name, None)
    # The locale check must use the candidate's locked Practices media.
    environment.pop("PRACTICE_MEDIA", None)
    environment["PYTHONDONTWRITEBYTECODE"] = "1"
    by_tip = {}
    for base, tip in ranges:
        by_tip.setdefault(tip, set()).add(base)
    for tip, bases in by_tip.items():
        with tempfile.TemporaryDirectory(prefix="inbe-pre-push-tree-") as directory:
            source = Path(directory)
            archive(tip, source)
            diff_environment = dict(environment, GIT_DIR=git_dir, GIT_WORK_TREE=directory,
                                    GIT_ATTR_SOURCE=tip)
            for base in sorted(bases):
                command = ["git", "diff", "--check", base, tip, "--"]
                run_check("whitespace", command, source, diff_environment, tip, failed)
            for name, command in plan(files, source):
                check_environment = environment
                if name == "app bundles":
                    check_environment = dict(environment, GIT_DIR=git_dir, RELEASE_READY_REVISION=tip)
                    check_environment.setdefault("RELEASE_READY_INCREMENTAL", "1")
                elif name == "Alpha web cadence":
                    check_environment = dict(environment, GIT_DIR=git_dir, RELEASE_READY_REVISION=tip,
                                             RELEASE_READY_GPU="hardware")
                    check_environment.setdefault("RELEASE_READY_INCREMENTAL", "1")
                run_check(name, command, source, check_environment, tip, failed,
                          stream=name in ("app bundles", "Alpha web cadence"))
    return failed


def main():
    try:
        if sys.argv[1:] == ["--unpushed"]:
            lines = [f"HEAD {git('rev-parse', 'HEAD').strip()} refs/heads/master "
                     f"{git('rev-parse', 'origin/master').strip()}"]
        else:
            lines = sys.stdin.read().splitlines()
        ranges = pushed_ranges(lines)
        files = changed_files(ranges)
        if not files:
            return 0
        failed = run(files, ranges)
    except subprocess.CalledProcessError as error:
        if error.stderr:
            print(error.stderr, end="", file=sys.stderr)
        print(f"pre-push: could not validate pushed sources: {error}", file=sys.stderr)
        return 1
    if failed:
        print("pre-push: not pushed. Fix: " + ", ".join(failed))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
