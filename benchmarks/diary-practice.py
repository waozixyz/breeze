"""Run the private native workload and preserve complete or failed measurements."""
import json
from pathlib import Path
import platform
import subprocess
import sys
from benchmark_inputs import compact, drift, snapshot, workload_scopes, file_sha256

root = Path(__file__).resolve().parents[1]
sdk, _ = workload_scopes(root)


def revision(path):
    return subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=path, text=True
    ).strip()


def compiler_fingerprint():
    path = sdk / "build/ziran-compile"
    return {"sha256": file_sha256(path), "bytes": path.stat().st_size,
            "mtime_ns": path.stat().st_mtime_ns}


before = snapshot(root)
result = {
    "breeze": revision(root),
    "practice": revision(root.parent / "practice"),
    "sdk": revision(sdk),
    "machine": platform.machine(),
    "viewport": [390, 780],
    "host_optimization": "O2",
    "source_inputs": compact(before),
    "compiler": compiler_fingerprint(),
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
after = snapshot(root)
result["source_inputs_after"] = compact(after)
result["source_drift"] = drift(before, after)
result["sources_stable"] = not result["source_drift"]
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
