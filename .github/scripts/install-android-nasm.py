#!/usr/bin/env python3
"""Use the official F-Droid assembler for the hosted Android parity build."""
import argparse
import hashlib
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile
import urllib.request

VERSION = "NASM version 2.16.03"
# Debian trixie's package, matching the pinned official F-Droid build image.
# SHA256 is from Debian's signed amd64 Packages index.
URL = "https://deb.debian.org/debian/pool/main/n/nasm/nasm_2.16.03-1_amd64.deb"
SHA256 = "e5096e91356d643f54d46f3ede1d8d44e45c81a3995fb057c28ec51e3791818f"


def verify(executable):
    result = subprocess.run([str(executable), "-v"], check=True, capture_output=True,
                            text=True, timeout=15)
    version = result.stdout.strip()
    if version != VERSION:
        raise SystemExit(f"Android/F-Droid parity requires {VERSION}; found {version!r}")
    print(f"{version} ({executable})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prefix", type=Path, help="Extract the exact host tool here")
    mode.add_argument("--check", action="store_true", help="Verify the official image's tool")
    args = parser.parse_args()
    if args.check:
        executable = shutil.which("nasm")
        if executable is None:
            raise SystemExit("Android/F-Droid parity requires NASM on PATH")
        verify(executable)
        return
    if platform.system() != "Linux" or platform.machine() != "x86_64":
        raise SystemExit("The pinned Android CI host tool requires Linux x86_64")
    prefix = args.prefix.resolve()
    prefix.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="android-nasm-") as temporary:
        package = Path(temporary) / "nasm.deb"
        digest = hashlib.sha256()
        with urllib.request.urlopen(URL, timeout=60) as response, package.open("wb") as output:
            while block := response.read(128 * 1024):
                digest.update(block)
                output.write(block)
        if digest.hexdigest() != SHA256:
            raise SystemExit("Pinned NASM package checksum mismatch")
        subprocess.run(["dpkg-deb", "--extract", str(package), str(prefix)], check=True)
    verify(prefix / "usr/bin/nasm")


if __name__ == "__main__":
    main()
