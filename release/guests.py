#!/usr/bin/env python3
"""Build and sign the Breeze downloaded-guest catalog.

The publisher key stays outside version control. This tool never prints or
copies the private key; it only passes its path to OpenSSL.

    python3 release/guests.py build --ziran /path/to/ziran/ziran --out DIR \
        [--key PATH] [--url-base URL]
    python3 release/guests.py verify --dir DIR [--pubkey PATH]

`build` compiles guest/pacer.tsx to a ZX01 image, hashes it and writes the
ASCII catalog.json plus its raw ML-DSA-44 signature in hexadecimal
(catalog.sig, no trailing newline). The catalog `file` field stays a plain
basename: hosts resolve image URLs against the catalog URL's own directory.
`--url-base` only reports where the catalog and images must be published.
`verify` re-checks a published directory against the publisher public key:
signature, schema, digests and sizes of every image it lists.
"""

import argparse
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
from datetime import datetime, timezone

DEFAULT_KEY = os.path.expanduser("~/.config/breeze/guests/publisher-private.pem")
DEFAULT_PUBKEY = os.path.expanduser("~/.config/breeze/guests/publisher-public.pem")
PRODUCTION_BASE = "https://innerbreeze.org/guests/"
SUPPORTED_OPS = ["breeze-guest"]
SIGNATURE_HEX = 4840
IMAGE_LIMIT = 64 * 1048576

GUESTS = [
    {
        "id": "breeze-pacer",
        "name": "Breeze Pacer",
        "version": "1.0.0",
        "source": "guest/pacer.tsx",
        "file": "breeze-pacer-1.0.0.zx"
    }
]

RESERVED = [
    "lumi", "habits", "practice", "lists", "diary", "library",
    "radio", "apps", "account", "profile", "guests", "breeze"
]


def die(message):
    print("guests.py: " + message, file=sys.stderr)
    raise SystemExit(1)


def run(command, **kwargs):
    result = subprocess.run(command, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, **kwargs)
    if result.returncode != 0:
        text = result.stderr.decode("utf-8", "replace").strip()
        die("command failed (" + " ".join(command[:2]) + "): " + text)
    return result.stdout


def sdk_root(ziran):
    return os.path.dirname(os.path.abspath(ziran))


def build_image(ziran, source, out_path):
    # The build runs from the SDK root; the source may live in the app repo.
    run([ziran, "build", os.path.abspath(source), "--target", "zx01",
         "-o", os.path.abspath(out_path)], cwd=sdk_root(ziran))
    if not os.path.isfile(out_path):
        die("build produced no image at " + out_path)
    check_image(out_path)


def check_image(path):
    # Match zx_image_is_current in the SDK's src/zx/wire.h.
    header = struct.Struct("<4sIII")
    with open(path, "rb") as image:
        data = image.read(header.size)
        size = os.fstat(image.fileno()).st_size
    if len(data) != header.size:
        die(f"truncated ZX01 header: {path}")
    magic, revision, length, flags = header.unpack(data)
    if magic != b"ZX01" or revision not in (1, 2) or length != size or flags:
        die(f"invalid or unsupported ZX01 header: {path}")


def public_key_bytes(pubkey_path):
    der = run(["openssl", "pkey", "-pubin", "-in", pubkey_path,
               "-outform", "DER"])
    # SPKI DER carries the 1,312-byte raw ML-DSA-44 key at the end.
    if len(der) < 1312:
        die("public key is shorter than a raw ML-DSA-44 key")
    return der[-1312:]


def sign(catalog_path, key_path):
    raw = run(["openssl", "pkeyutl", "-sign", "-rawin",
               "-inkey", key_path, "-in", catalog_path])
    if len(raw) != SIGNATURE_HEX // 2:
        die("signature is %d bytes, expected %d" % (len(raw), SIGNATURE_HEX // 2))
    return raw


def check_schema(catalog):
    if not isinstance(catalog, dict):
        die("catalog is not an object")
    if set(catalog) != {"version", "published", "guests"}:
        die("catalog fields must be exactly version, published, guests")
    if catalog["version"] != 1:
        die("catalog version must be 1")
    published = catalog["published"]
    if not isinstance(published, str) or not re.fullmatch(
        r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})",
        published
    ):
        die("catalog published must be ISO-8601")
    if not isinstance(catalog["guests"], list) or not catalog["guests"]:
        die("catalog guests must be a nonempty array")
    seen = set()
    for entry in catalog["guests"]:
        if not isinstance(entry, dict):
            die("guest entry is not an object")
        if set(entry) != {"id", "name", "version", "sha256", "size",
                          "ops", "file"}:
            die("guest entry fields must be exactly id, name, version, "
                "sha256, size, ops, file")
        if not isinstance(entry["id"], str) or not re.fullmatch(
            r"[a-z][a-z0-9-]{0,62}", entry["id"]
        ):
            die("guest id invalid: " + repr(entry["id"]))
        if entry["id"] in RESERVED:
            die("guest id is reserved: " + entry["id"])
        if entry["id"] in seen:
            die("guest id duplicated: " + entry["id"])
        seen.add(entry["id"])
        if not isinstance(entry["name"], str) or not 1 <= len(entry["name"]) <= 128:
            die("guest name invalid")
        if not isinstance(entry["version"], str) or not entry["version"] \
                or len(entry["version"]) > 32:
            die("guest version invalid")
        if not isinstance(entry["sha256"], str) or not re.fullmatch(
            r"[0-9a-f]{64}", entry["sha256"]
        ):
            die("guest sha256 invalid")
        size = entry["size"]
        if not isinstance(size, int) or isinstance(size, bool) \
                or not 1 <= size <= IMAGE_LIMIT:
            die("guest size invalid")
        ops = entry["ops"]
        if not isinstance(ops, list) or len(set(ops)) != len(ops) \
                or any(op not in SUPPORTED_OPS for op in ops):
            die("guest ops invalid")
        file_name = entry["file"]
        if not isinstance(file_name, str) or not re.fullmatch(
            r"[A-Za-z0-9][A-Za-z0-9._-]*", file_name
        ) or not file_name.endswith(".zx"):
            die("guest file must be a plain .zx basename: " + repr(file_name))


def cmd_build(args):
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    entries = []
    for guest in GUESTS:
        image = os.path.join(out, guest["file"])
        build_image(args.ziran, os.path.join(repo, guest["source"]), image)
        data = open(image, "rb").read()
        entries.append({
            "id": guest["id"],
            "name": guest["name"],
            "version": guest["version"],
            "sha256": hashlib.sha256(data).hexdigest(),
            "size": len(data),
            "ops": list(SUPPORTED_OPS),
            "file": guest["file"]
        })
        print("built " + guest["file"] + " sha256 " + entries[-1]["sha256"]
              + " size " + str(entries[-1]["size"]))
    catalog = {
        "version": 1,
        "published": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "guests": entries
    }
    catalog_path = os.path.join(out, "catalog.json")
    # Compact ASCII: the signature covers the exact bytes on disk.
    text = json.dumps(catalog, ensure_ascii=True, separators=(",", ":"))
    text.encode("ascii")
    with open(catalog_path, "w", encoding="ascii", newline="") as handle:
        handle.write(text)
    raw = sign(catalog_path, args.key)
    with open(os.path.join(out, "catalog.sig"), "w", encoding="ascii",
              newline="") as handle:
        handle.write(raw.hex())
    base = args.url_base or PRODUCTION_BASE
    if not base.endswith("/"):
        base += "/"
    print("catalog " + base + "catalog.json")
    for entry in entries:
        print("image " + base + entry["file"] + " -> " + entry["sha256"])


def cmd_verify(args):
    directory = os.path.abspath(args.dir)
    catalog_path = os.path.join(directory, "catalog.json")
    sig_path = os.path.join(directory, "catalog.sig")
    text = open(catalog_path, "rb").read()
    text.decode("ascii")
    hex_sig = open(sig_path, "rb").read().decode("ascii").strip()
    if not re.fullmatch(r"[0-9a-fA-F]{%d}" % SIGNATURE_HEX, hex_sig):
        die("signature is not %d hex characters" % SIGNATURE_HEX)
    raw = bytes.fromhex(hex_sig)
    check_schema(json.loads(text.decode("ascii")))
    public_key_bytes(args.pubkey)
    with tempfile.NamedTemporaryFile(suffix=".sig", delete=False) as handle:
        handle.write(raw)
        raw_path = handle.name
    try:
        result = subprocess.run(
            ["openssl", "pkeyutl", "-verify", "-rawin", "-pubin",
             "-inkey", args.pubkey, "-in", catalog_path, "-sigfile", raw_path],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    finally:
        os.unlink(raw_path)
    if result.returncode != 0:
        die("signature does not verify: "
            + result.stderr.decode("utf-8", "replace").strip())
    catalog = json.loads(text.decode("ascii"))
    for entry in catalog["guests"]:
        image = os.path.join(directory, entry["file"])
        if not os.path.isfile(image):
            die("missing image " + entry["file"])
        check_image(image)
        data = open(image, "rb").read()
        digest = hashlib.sha256(data).hexdigest()
        if digest != entry["sha256"]:
            die("digest mismatch for " + entry["file"] + ": " + digest)
        if len(data) != entry["size"]:
            die("size mismatch for " + entry["file"])
        print("verified " + entry["file"] + " sha256 " + digest)
    print("catalog signature and images verify")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    build = sub.add_parser("build", help="build and sign the catalog")
    build.add_argument("--ziran", required=True,
                       help="path to the ziran driver (SDK root parent)")
    build.add_argument("--out", required=True, help="output directory")
    build.add_argument("--key", default=DEFAULT_KEY,
                       help="publisher private key (never printed)")
    build.add_argument("--url-base", default=None,
                       help="report publication base for the catalog")
    build.set_defaults(func=cmd_build)
    verify = sub.add_parser("verify", help="verify a published directory")
    verify.add_argument("--dir", required=True, help="directory to verify")
    verify.add_argument("--pubkey", default=DEFAULT_PUBKEY,
                        help="publisher public key")
    verify.set_defaults(func=cmd_verify)
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
