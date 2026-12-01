#!/bin/sh
# Fetch the dependencies pinned in ziran.lock and link each checkout under
# build/packages/<name>. The Ziran package tool comes from the toolchain commit
# in the same lock, so a fresh clone needs only git, make, and a C compiler.
#
# Sources already on disk are used before the network: set
# ZIRAN_PACKAGE_SOURCES to a directory of checkouts, or build from F-Droid,
# whose srclibs in ../srclib are found automatically. Each must contain the
# locked commit; see scripts/seed-package-sources.py.
#
#   sh scripts/packages.sh            # use ziran.local.toml overrides if present
#   sh scripts/packages.sh --locked   # release/CI: exact lock, no overrides
#   sh scripts/packages.sh --offline  # use only the package cache
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"

# Builds started together share the Ziran source cache and build/packages.
# One run at a time: a concurrent relink once followed another run's fresh
# links and planted self-links inside every package checkout.
if [ -z "${PACKAGES_LOCK_HELD:-}" ] && command -v flock >/dev/null 2>&1; then
    mkdir -p build
    PACKAGES_LOCK_HELD=1 exec flock build/packages.lock sh "$root/scripts/packages.sh" "$@"
fi

flags=""
for argument in "$@"; do
    case "$argument" in
        --locked|--offline) flags="$flags $argument" ;;
        *) echo "usage: sh scripts/packages.sh [--locked] [--offline]" >&2; exit 2 ;;
    esac
done

# Ziran's Makefile is GNU make; on the BSDs that is gmake, not make.
gnu_make=$(command -v gmake || command -v make)

toolchain_field() {
    python3 -c 'import json, sys; print(json.load(open("ziran.lock"))["toolchain"][sys.argv[1]])' "$1"
}

# Share Ziran's advisory locks across projects. The inherited descriptor
# keeps the lock held by this shell after Python exits.
lock_cache_fd() {
    python3 -c 'import fcntl, sys; fcntl.flock(int(sys.argv[1]), fcntl.LOCK_EX)' "$1"
}

tool_url=$(toolchain_field url)
tool_commit=$(toolchain_field commit)
tool_sources="${XDG_CACHE_HOME:-$HOME/.cache}/ziran/sources"
tool_cache="$tool_sources/$(python3 -c 'import hashlib, sys; print("p" + hashlib.sha256(f"{sys.argv[1]}\n{sys.argv[2]}".encode()).hexdigest()[:16])' "$tool_url" "$tool_commit")"
ziran=${ZIRAN:-"$tool_cache/build/bin/ziran"}

# Cold pack generation can outlast the Git proxy's request timeout. Retry
# the same fetch while leaving pin and checkout validation to the caller.
retry_fetch() {
    attempt=1
    until "$@"; do
        status=$?
        if [ "$attempt" -eq 3 ] || [ "$status" -eq 126 ] || [ "$status" -eq 127 ]; then
            return "$status"
        fi
        echo "packages: fetch failed (attempt $attempt/3), retrying" >&2
        sleep 20
        attempt=$((attempt + 1))
    done
}

python3 scripts/seed-package-sources.py
# Bootstrap the pinned compiler once, directly in its cache checkout: that is
# the checkout Ziran's package commands accept as the pinned launcher, so a
# later package command reuses this binary instead of building it again. A
# published entry is never modified here: anything short of a real checkout
# directory of this exact pin from this lock's origin fails closed instead
# of repairing it and running a possibly stale binary.
if [ -z "${ZIRAN:-}" ]; then
    mkdir -p "$tool_sources"
    # PkgCheckout appends .lock to the cache path itself. Keep the descriptor
    # in this shell, out of Git hooks and background maintenance.
    exec 9>>"${tool_cache}.lock"
    lock_cache_fd 9
    if [ -e "$tool_cache" ] && [ ! -d "$tool_cache" ]; then
        echo "packages: Ziran cache entry is not a checkout directory: $tool_cache" >&2
        exit 1
    fi
    if [ -L "$tool_cache" ]; then
        echo "packages: Ziran cache entry is a symlink: $tool_cache" >&2
        exit 1
    fi
    if [ ! -d "$tool_cache" ]; then
        case " $flags " in
            *" --offline "*)
                echo "packages: Ziran $tool_commit is not bootstrapped" >&2
                exit 1 ;;
        esac
        tool_staging=$(python3 - "$tool_sources" "${tool_cache##*/}" <<'PY'
import sys
import tempfile
print(tempfile.mkdtemp(dir=sys.argv[1], prefix=sys.argv[2] + ".tmp-bootstrap."))
PY
)
        trap 'rm -rf "$tool_staging"' 0
        git -C "$tool_staging" init -q 9>&-
        git -C "$tool_staging" remote add origin "$tool_url" 9>&-
        if ! retry_fetch git -C "$tool_staging" fetch -q --no-tags --depth 1 "$tool_url" "$tool_commit" 9>&-; then
            echo "packages: cannot fetch Ziran $tool_url at $tool_commit" >&2
            exit 1
        fi
        git -C "$tool_staging" checkout -q --detach FETCH_HEAD 9>&-
        if [ "$(git -C "$tool_staging" rev-parse HEAD 9>&-)" != "$tool_commit" ]; then
            echo "packages: Ziran checkout does not match $tool_commit" >&2
            exit 1
        fi
        # A whole checkout becomes visible at once. A concurrent publisher's
        # populated entry wins over this private checkout.
        python3 - "$tool_staging" "$tool_cache" <<'PY'
import errno
import os
import shutil
import sys
try:
    os.rename(sys.argv[1], sys.argv[2])
except OSError as error:
    shutil.rmtree(sys.argv[1], ignore_errors=True)
    # Losing the race to a concurrent publisher is expected; every other
    # rename failure must surface instead of silently dropping the entry.
    if error.errno not in (errno.EEXIST, errno.ENOTEMPTY):
        raise
PY
        trap - 0
    fi
    # A concurrent caller can publish the entry between the checks above
    # and the rename race; validate the physical entry again before using it.
    if [ -L "$tool_cache" ] || [ ! -d "$tool_cache" ]; then
        echo "packages: Ziran cache entry is not a checkout directory: $tool_cache" >&2
        exit 1
    fi
    # Fail closed unless the entry is its own checkout of this exact pin from
    # this lock's unique origin.
    if [ "$(git -C "$tool_cache" rev-parse --show-toplevel 9>&- 2>/dev/null || true)" \
        != "$(cd "$tool_cache" && pwd -P)" ]; then
        echo "packages: Ziran cache entry is not its own checkout: $tool_cache" >&2
        exit 1
    fi
    if [ "$(git -C "$tool_cache" config --get-all remote.origin.url 9>&- 2>/dev/null || true)" != "$tool_url" ]; then
        echo "packages: Ziran cache checkout does not match $tool_url" >&2
        exit 1
    fi
    if [ "$(git -C "$tool_cache" rev-parse HEAD 9>&- 2>/dev/null || true)" != "$tool_commit" ]; then
        echo "packages: Ziran checkout does not match $tool_commit" >&2
        exit 1
    fi
    # Previous versions created a lock inside the checkout. Only remove that
    # empty housekeeping file, with its legacy lock held alongside ours.
    python3 - "$tool_cache" 9>&- <<'PY'
import errno
import fcntl
import os
import stat
import subprocess
import sys

def housekeeping(entry):
    return (stat.S_ISREG(entry.st_mode) and entry.st_size == 0 and
            entry.st_nlink == 1 and entry.st_uid == os.geteuid())

def unchanged(candidate, entry):
    return (housekeeping(entry) and os.path.samestat(candidate, entry) and
            (candidate.st_mtime_ns, candidate.st_ctime_ns) == (entry.st_mtime_ns, entry.st_ctime_ns))

def migrate(cache):
    directory = os.open(cache, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        try:
            candidate = os.stat(".lock", dir_fd=directory, follow_symlinks=False)
            if not housekeeping(candidate):
                return
            legacy = os.open(".lock", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
        except OSError as error:
            # The legacy entry may have disappeared or been replaced.
            if error.errno in (errno.ENOENT, errno.ELOOP, errno.EACCES):
                return
            raise
        with os.fdopen(legacy, "rb") as lock:
            if not unchanged(candidate, os.fstat(lock.fileno())):
                return
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
            for command in (("ls-files", "-z"), ("ls-tree", "-z", "HEAD")):
                if subprocess.check_output(["git", "-C", cache, *command, "--", ".lock"]):
                    return
            try:
                current = os.stat(".lock", dir_fd=directory, follow_symlinks=False)
                if unchanged(candidate, os.fstat(lock.fileno())) and unchanged(candidate, current):
                    os.unlink(".lock", dir_fd=directory)
            except FileNotFoundError:
                pass
    finally:
        os.close(directory)

migrate(sys.argv[1])
PY
    if [ ! -f "$tool_cache/Makefile" ]; then
        # A CI source cache restore can supply just the pinned Git metadata.
        if ! python3 - "$tool_cache" <<'PY'
import os
import sys

sys.exit(bool(set(os.listdir(sys.argv[1])) - {".git"}))
PY
        then
            echo "packages: Ziran cache checkout is incomplete: $tool_cache" >&2
            exit 1
        fi
        git -C "$tool_cache" checkout -q --detach --force "$tool_commit" 9>&-
    fi
    if [ ! -x "$ziran" ]; then
        # Ziran holds this same lock around the pinned compiler build, so a
        # concurrent launcher or project cannot build it twice. Recheck the
        # binary while the lock is held, then build the pinned compiler here.
        mkdir -p "$tool_cache/build"
        exec 8>>"$tool_cache/build/.package-build.lock"
        lock_cache_fd 8
        if [ ! -x "$ziran" ]; then
            env -u DISPLAY -u WAYLAND_DISPLAY "$gnu_make" -C "$tool_cache" -s \
                BUILD_DIR="$tool_cache/build" "$ziran" >&2 8>&- 9>&-
        fi
        exec 8>&-
    fi
    exec 9>&-
fi

case " $flags " in
    # shellcheck disable=SC2086
    *" --offline "*) "$ziran" fetch $flags ;;
    # shellcheck disable=SC2086
    *) retry_fetch "$ziran" fetch $flags ;;
esac

links="$root/build/packages"
staging="$links.tmp"
rm -rf "$staging"
mkdir -p "$staging"

# Resolve the complete requested set in one validated graph. JSON keeps paths
# containing spaces, quotes or newlines intact; validate every row before links.
# shellcheck disable=SC2086
python3 - "$ziran" "$staging" $flags <<'PY'
import json
import os
from pathlib import Path
import subprocess
import sys

packages = [
    ("ziran", "ziran"),
    ("kryon", "kryon"),
    ("css", "css"),
    ("oqs", "oqs"),
    ("libwebp", "libwebp"),
    # Kryon's image decoders and their pinned native source packages.
    ("webp", "webp"),
    ("image-codec", "image-codec"),
    ("avif", "avif"),
    ("libavif", "libavif"),
    ("dav1d", "dav1d"),
    # Kryon's Ogg Opus decoder and its pinned native source packages.
    ("audio", "audio"),
    ("libopus", "libopus"),
    ("libsamplerate", "libsamplerate"),
    ("game2d", "game2d"),
    ("qrcode", "qrcode"),
    ("plot", "plot"),
    ("mingcute", "mingcute"),
    ("entity", "entity"),
    ("apps", "apps"),
    ("habits", "habits"),
    ("crypto", "crypto"),
    ("mesh-client", "mesh_client"),
    ("practices", "practices"),
    ("sqlite", "sqlite"),
    ("curl", "curl"),
    ("liboqs", "liboqs"),
    ("monocypher", "monocypher"),
    ("rini", "rini"),
]
command = [sys.argv[1], "pkg", "paths", *(selector for _, selector in packages), *sys.argv[3:]]
result = subprocess.run(command, stdout=subprocess.PIPE, text=True)
if result.returncode != 0:
    raise SystemExit(result.returncode)
try:
    rows = json.loads(result.stdout)
except ValueError:
    raise SystemExit("packages: invalid batch path response")
if not isinstance(rows, list) or len(rows) != len(packages):
    raise SystemExit("packages: incomplete batch path response")
for (name, selector), row in zip(packages, rows):
    if (not isinstance(row, dict) or set(row) != {"selector", "path"} or
            row["selector"] != selector or not isinstance(row["path"], str) or
            "\0" in row["path"] or not Path(row["path"]).is_absolute()):
        raise SystemExit("packages: invalid batch path for " + name)
    if not Path(row["path"]).is_dir():
        raise SystemExit("packages: no checkout for " + name)
for (name, _), row in zip(packages, rows):
    os.symlink(row["path"], Path(sys.argv[2]) / name)
PY

rm -rf "$links"
mv "$staging" "$links"
printf '%s\n' "$tool_commit" > "$links/.complete"
