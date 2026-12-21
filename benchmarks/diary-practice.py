"""Run the private native workload and preserve complete or failed measurements."""
import json
import hashlib
from pathlib import Path
import platform
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
projects = root.parents[1]
sources = [
    root / "practice-close.test.tsx", root / "tests/practice-close.c",
    root / "benchmarks/diary-practice.sh", root / "benchmarks/diary-practice.py",
    root / "ziran.toml", root / "ziran.lock",
    root / "app.tsx", root / "benchmarks/diary-practice.c",
    root / "src/shell/mini-player.tsx", root / "src/shell/mini-player.css",
    root.parent / "practice/view.tsx", root.parent / "practice/installed.ts",
    projects / "ziran/src/platform/gpu/scene.c",
    projects / "ziran/src/zx/ui/host.c", projects / "ziran/src/zx/ui/view.c",
    projects / "ziran/src/zx/ui/input.c", projects / "ziran/src/zx/ui/internal.h",
    projects / "ziran/src/ui/tree.c",
]
# Include linked application/module bodies; fixture-only fingerprints omit
# changes in the actual editor and runner this workload executes.
for checkout in (root, root.parent / "practice", root.parent / "diary", projects / "ziran"):
    names = subprocess.check_output(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        cwd=checkout).decode().split("\0")
    sources.extend(checkout / name for name in names
                   if Path(name).suffix in {".c", ".h", ".tsx", ".ts", ".css", ".sh", ".py", ".toml", ".lock", ".mjs"}
                   and (checkout / name).is_file())
sources = sorted(set(sources))


def revision(path):
    return subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=path, text=True
    ).strip()


def fingerprints():
    return {str(path.relative_to(projects)): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sources}


def compiler_fingerprint():
    path = projects / "ziran/build/ziran-compile"
    digest = hashlib.sha256()
    with path.open("rb") as binary:
        for block in iter(lambda: binary.read(65536), b""):
            digest.update(block)
    return {"sha256": digest.hexdigest(), "bytes": path.stat().st_size,
            "mtime_ns": path.stat().st_mtime_ns}


result = {
    "breeze": revision(root),
    "practice": revision(root.parent / "practice"),
    "sdk": revision(root.parents[1] / "ziran"),
    "machine": platform.machine(),
    "viewport": [390, 780],
    "host_optimization": "O2",
    "source_sha256": fingerprints(),
    "compiler": compiler_fingerprint(),
    "working_tree_status": {
        name: subprocess.check_output(["git", "status", "--short", "--untracked-files=no"],
                                      cwd=path, text=True).splitlines()
        for name, path in [("breeze", root), ("practice", root.parent / "practice"),
                           ("sdk", projects / "ziran")]
    },
    "clock": "60Hz logical clock shared by native editor deadlines and frame callbacks; POSIX wall/CPU clocks measure actual work",
    "prior_invalid_run": "Whole-document text was mistakenly sent to one active RichEditor paragraph. That run is not a performance baseline. The resulting 358x18762 CSS box failure is retained in the GPU regression.",
    "measurements": [],
    "content_preservation": None,
}
tail = []
with subprocess.Popen(
    ["sh", "benchmarks/diary-practice.sh"], cwd=root,
    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
) as process:
    for line in process.stdout:
        print(line, end="", flush=True)
        tail = (tail + [line.rstrip()])[-8:]
        if line.startswith("BREEZE_BENCH "):
            result["measurements"].append(json.loads(line[len("BREEZE_BENCH "):]))
        if line.startswith("BREEZE_CONTENT "):
            result["content_preservation"] = json.loads(line[len("BREEZE_CONTENT "):])
    result["exit_code"] = process.wait()
result["source_sha256_after"] = fingerprints()
result["sources_stable"] = result["source_sha256"] == result["source_sha256_after"]
result["compiler_after"] = compiler_fingerprint()
result["compiler_stable"] = result["compiler"] == result["compiler_after"]
expected = {(mode, work, trial, samples)
            for mode in ("diary", "floating_ticking", "floating_paused")
            for work, samples in (("frame", 240), ("input_and_frame", 80), ("scene_update", 30))
            for trial in range(5)}
actual = {(m["mode"], m["work"], m["trial"], m["samples"]) for m in result["measurements"]}
result["complete"] = (result["exit_code"] == 0 and len(result["measurements"]) == 45
                      and actual == expected and result["sources_stable"]
                      and result["compiler_stable"]
                      and result["content_preservation"] is not None
                      and result["content_preservation"]["preserved"] is True)
if not result["complete"]:
    result["failure_tail"] = tail
(root / "benchmarks/diary-practice-results.json").write_text(
    json.dumps(result, indent=2) + "\n"
)
sys.exit(0 if result["complete"] else result["exit_code"] or 1)
