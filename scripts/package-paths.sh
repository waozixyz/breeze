#!/bin/sh
# Prints the app's source roots and each linked dependency's named module
# paths. scripts/packages.sh links dependencies under build/packages.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if [ -n "${MESH_CLIENT_DIR:-}" ]; then
    # Standalone storage tests also retain unqualified protocol imports.
    printf '%s\n' --module-path "$MESH_CLIENT_DIR"
fi
# Read the app and Kryon source roots so every platform resolves
# the same named modules without file-relative imports.
packages=${1:-build/packages}
python3 - "$root" "$packages" <<'PY'
from pathlib import Path
import sys

root = Path(sys.argv[1])
def module_roots(manifest):
    text = manifest.read_text()
    try:
        import tomllib
        roots = tomllib.loads(text)["package"]["module_roots"]
    except ModuleNotFoundError:
        # Python before 3.11, as on the Ubuntu 22.04 package builders: the
        # manifest keeps module_roots as one list of strings on one line.
        import ast
        import re
        roots = ast.literal_eval(re.search(r"^module_roots\s*=\s*(\[[^\]]*\])", text, re.M).group(1))
    return roots
for directory in module_roots(root / "ziran.toml"):
    print("--module-path")
    print(root / directory)
practices = Path(sys.argv[2]) / "practices"
for directory in module_roots(practices / "ziran.toml"):
    print("--module-path")
    print("practices=" + str(practices / directory))
habits = Path(sys.argv[2]) / "habits"
for directory in module_roots(habits / "ziran.toml"):
    print("--module-path")
    print("habits=" + str(habits / directory))
kryon = Path(sys.argv[2]) / "kryon"
for directory in module_roots(kryon / "ziran.toml"):
    print("--module-path")
    print(kryon / directory)
    print("--module-path")
    print("kryon=" + str(kryon / directory))
PY
for path in apps=apps/src css=css/src \
    crypto=crypto/src entity=entity/src plot=plot/src qrcode=qrcode/src \
    oqs=oqs/src mingcute=mingcute/src mesh_client=mesh-client \
    webp=webp/src image_codec=image-codec/src avif=avif/src \
    avif=avif/src/bridge audio=audio/src; do
    directory="$packages/${path#*=}"
    if [ "${path%%=*}" = mesh_client ] && [ -n "${MESH_CLIENT_DIR:-}" ]; then
        directory=$MESH_CLIENT_DIR
    fi
    printf '%s\n' --module-path "${path%%=*}=$directory"
done
