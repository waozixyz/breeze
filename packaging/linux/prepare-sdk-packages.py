#!/usr/bin/env python3
"""Construct SDK checkouts from the read-only, locked Git source cache."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from locked_source_id import source_id


def checkout(entry, source_cache, sdk_cache):
    url = entry["url"]
    commit = entry["commit"]
    cache_id = source_id(url, commit)
    metadata = source_cache / cache_id / ".git"
    objects = metadata / "objects"
    target = sdk_cache / cache_id
    if not objects.is_dir():
        raise SystemExit(f"SDK source cache is missing {url} at {commit}")
    if target.is_dir():
        git = ["git", "-C", target]
        head = subprocess.check_output([*git, "rev-parse", "HEAD"], text=True).strip()
        origin = subprocess.check_output([*git, "remote", "get-url", "origin"], text=True).strip()
        if head != commit or origin != url:
            raise SystemExit(f"SDK checkout at {target} does not match {url} at {commit}")
        subprocess.run([*git, "diff", "--quiet", "HEAD", "--"], check=True)
        return target

    # Only borrow immutable objects. Git settings, the index, the worktree and
    # all build outputs belong to the SDK. Keep the checkout in this build's
    # cache, where the read-only object mount stays available.
    with tempfile.TemporaryDirectory(prefix=f"{cache_id}-", dir=sdk_cache) as scratch:
        staging = Path(scratch) / "checkout"
        subprocess.run(["git", "init", "--quiet", staging], check=True)
        git = ["git", "-C", staging]
        (staging / ".git/objects/info/alternates").write_text(f"{objects}\n")
        if (metadata / "shallow").is_file():
            shutil.copyfile(metadata / "shallow", staging / ".git/shallow")
        subprocess.run([*git, "remote", "add", "origin", url], check=True)
        subprocess.run([*git, "checkout", "--quiet", "--detach", commit], check=True)
        staging.rename(target)
    return target


def main():
    source_cache = Path(sys.argv[1])
    if not source_cache.is_dir():
        raise SystemExit(f"SDK source cache is not mounted at {source_cache}")
    source_cache = source_cache.resolve()
    sdk_cache = Path(os.environ["XDG_CACHE_HOME"]) / "ziran/sources"
    sdk_cache.mkdir(parents=True, exist_ok=True)
    lock = json.loads(Path("ziran.lock").read_text())
    for entry in lock["packages"]:
        checkout(entry, source_cache, sdk_cache)
    toolchain = checkout(lock["toolchain"], source_cache, sdk_cache).resolve()
    build_dir = toolchain / "build"
    print(f"Building locked Ziran toolchain in SDK at {toolchain}", flush=True)
    subprocess.run(
        ["make", "-C", toolchain, f"BUILD_DIR={build_dir}", build_dir / "bin/ziran"],
        check=True,
    )


if __name__ == "__main__":
    main()
