"""Check a ZX01 image header as the SDK reader does (docs/zx/image.md).

Usage: python3 release/zx01.py IMAGE...
"""
import struct
import sys

HEADER = struct.Struct('<4sIII')
FEATURES = 7  # compact instructions, blocks and exact text
OPTIONAL = 16 | 32  # parents of kinds of values, and source lines: the reader takes both


def check(data, name):
    if len(data) < HEADER.size:
        raise ValueError(f'Truncated ZX01 header: {name}')
    magic, revision, length, features = HEADER.unpack_from(data)
    if magic != b'ZX01' or revision not in (1, 2) or length != len(data) or features & ~OPTIONAL != FEATURES:
        raise ValueError(f'Expected a current ZX01 image (revision 1 or 2, features {FEATURES}, not {features}): {name}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__.strip())
    for path in sys.argv[1:]:
        with open(path, 'rb') as image:
            check(image.read(), path)
