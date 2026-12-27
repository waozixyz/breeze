#!/usr/bin/env python3
"""Check that the catalog takes only images that Ziran reads, with a freshly built Pacer or a supplied image."""
import contextlib
import io
from pathlib import Path
import sys
import tempfile

import guests


def main():
    root = Path(__file__).resolve().parents[1]
    ziran = str(root.parents[1] / "ziran/ziran/ziran")
    with tempfile.TemporaryDirectory() as directory:
        image = Path(directory) / "pacer.zx"
        if len(sys.argv) == 1:
            guests.build_image(ziran, root / "guest/pacer.tsx", image)
        else:
            image = Path(sys.argv[1])
        guests.check_image(ziran, image)
        data = image.read_bytes()
        candidate = Path(directory) / "candidate.zx"
        for name, bad in {
            "magic": b"ZX00" + data[4:],
            "revision": data[:4] + (99).to_bytes(4, "little") + data[8:],
            "flags": data[:12] + (1).to_bytes(4, "little") + data[16:],
            "short header": data[:15],
            "short payload": data[:-1],
            "trailing byte": data + b"x",
            "damaged code": data[:len(data) // 2] + bytes([data[len(data) // 2] ^ 255])
            + data[len(data) // 2 + 1:],
        }.items():
            candidate.write_bytes(bad)
            with contextlib.redirect_stderr(io.StringIO()):
                try:
                    guests.check_image(ziran, candidate)
                except SystemExit as error:
                    if error.code == 1:
                        continue
                    raise
            raise AssertionError(f"accepted invalid image ({name})")
    print("Pacer image and seven rejection cases passed")


if __name__ == "__main__":
    main()
